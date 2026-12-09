# SPDX-License-Identifier: MIT
# Copyright (C) 2026 Joonhoe Kim
# Streams a camera and records over time what the Windows 3A chose (WinRT MediaCapture + MediaFrameReader).
#   - control values: focus position and focus state, exposure, ISO, white balance
#   - every item of the capture metadata attached to each frame (MFSampleExtension_CaptureMetadata), keyed by GUID
#   - -FocusTest: sends the lens by hand to the minimum and the maximum, switches to continuous autofocus and records how it focuses (writes the focus mode)
# Usage: powershell -ExecutionPolicy Bypass -File tools\windows\camera-trace.ps1 -Camera Rear -Out <tsv> [-Seconds 5] [-FocusTest]
param([string]$Camera = 'Rear', [Parameter(Mandatory)][string]$Out, [double]$Seconds = 5, [switch]$FocusTest, [int]$Width = 1920, [int]$Height = 1080)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.Capture.MediaCapture, Windows.Media.Capture, ContentType = WindowsRuntime]
$null = [Windows.Media.Capture.Frames.MediaFrameSourceGroup, Windows.Media.Capture, ContentType = WindowsRuntime]
$null = [Windows.Media.Devices.VideoDeviceController, Windows.Media.Devices, ContentType = WindowsRuntime]
$null = [Windows.Media.Devices.FocusSettings, Windows.Media.Devices, ContentType = WindowsRuntime]
$ext = [System.WindowsRuntimeSystemExtensions].GetMethods()
$asTaskOp = $ext | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
$asTaskAct = $ext | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction' } | Select-Object -First 1
function Wait-Op($op, [Type]$t) {
    $task = $asTaskOp.MakeGenericMethod($t).Invoke($null, @($op))
    try { [void]$task.Wait(15000) } catch { throw $task.Exception.InnerException }
    $task.Result
}
function Wait-Act($op) {
    $task = $asTaskAct.Invoke($null, @($op))
    try { if (-not $task.Wait(20000)) { throw "timed out ($($task.Status))" } } catch { if ($task.Exception) { throw $task.Exception.InnerException } else { throw } }
}

$groups = Wait-Op ([Windows.Media.Capture.Frames.MediaFrameSourceGroup]::FindAllAsync()) ([System.Collections.Generic.IReadOnlyList[Windows.Media.Capture.Frames.MediaFrameSourceGroup]])
$group = $groups | Where-Object { $_.DisplayName -match $Camera -and ($_.SourceInfos | Where-Object { $_.SourceKind -eq 'Color' }) } | Select-Object -First 1
if (-not $group) { throw "no color source group matching '$Camera': $(($groups | ForEach-Object DisplayName) -join ', ')" }
$mc = New-Object Windows.Media.Capture.MediaCapture
$st = New-Object Windows.Media.Capture.MediaCaptureInitializationSettings
$st.SourceGroup = $group
$st.SharingMode = 'ExclusiveControl'
$st.StreamingCaptureMode = 'Video'
$st.MemoryPreference = 'Cpu'
Wait-Act ($mc.InitializeAsync($st))
$src = $null
foreach ($kv in $mc.FrameSources) { if ($kv.Value.Info.SourceKind -eq 'Color' -and $kv.Value.Info.MediaStreamType -eq 'VideoRecord') { $src = $kv.Value } }
if (-not $src) { foreach ($kv in $mc.FrameSources) { if ($kv.Value.Info.SourceKind -eq 'Color') { $src = $kv.Value } } }
$fmt = $src.SupportedFormats | Where-Object { $_.VideoFormat.Width -eq $Width -and $_.VideoFormat.Height -eq $Height } |
    Sort-Object { $_.FrameRate.Numerator / $_.FrameRate.Denominator } -Descending | Select-Object -First 1
if ($fmt) { Wait-Act ($src.SetFormatAsync($fmt)) }
$reader = Wait-Op ($mc.CreateFrameReaderAsync([Windows.Media.Capture.Frames.MediaFrameSource]$src)) ([Windows.Media.Capture.Frames.MediaFrameReader])
$status = Wait-Op ($reader.StartAsync()) ([Windows.Media.Capture.Frames.MediaFrameReaderStartStatus])
$vdc = $mc.VideoDeviceController
$fc = $vdc.FocusControl
$metaKey = [guid]'2EBE23A8-FAF5-444A-A6A2-EB810880AB5D'
$sw = [Diagnostics.Stopwatch]::StartNew()
$rows = New-Object System.Collections.Generic.List[string]
$rows.Add("# group=$($group.DisplayName) format=$($src.CurrentFormat.Subtype) $($src.CurrentFormat.VideoFormat.Width)x$($src.CurrentFormat.VideoFormat.Height) reader=$status")
$rows.Add("# focus supported=$($fc.Supported) min=$($fc.Min) max=$($fc.Max) step=$($fc.Step) modes=$($fc.SupportedFocusModes -join ',')")
$rows.Add("ms`tphase`tfocus`tfocus_state`tfocus_mode`texposure`tiso`twb`tframe_ticks`tmetadata")
$lastTicks = $null

function Format-Map($m) {
    $parts = foreach ($kv in $m) {
        $v = $kv.Value
        if ($v -is [byte[]]) { $v = 'hex:' + (($v | ForEach-Object { $_.ToString('x2') }) -join '') }
        elseif ($null -ne $v -and $v -isnot [string] -and $v -isnot [ValueType]) {
            $inner = $null
            try { $inner = Format-Map $v } catch {}
            $v = if ($inner) { "{$inner}" } else { "[$($v.GetType().Name)]" }
        }
        "$($kv.Key)=$v"
    }
    $parts -join ';'
}
function Read-Val($c) { try { if ($c.Supported) { $c.Value } else { '' } } catch { 'err' } }
function Sample([string]$phase) {
    $meta = ''; $ticks = ''
    $f = $reader.TryAcquireLatestFrame()
    if ($f) {
        try {
            $ticks = $f.SystemRelativeTime.Ticks
            $meta = (Format-Map $f.Properties)
        } catch { $meta = "err:$($_.Exception.Message)" } finally { $f.Dispose() }
    }
    $fs = ''; $fm = ''
    try { $fs = $fc.FocusState; $fm = $fc.Mode } catch {}
    $rows.Add(("{0}`t{1}`t{2}`t{3}`t{4}`t{5}`t{6}`t{7}`t{8}`t{9}" -f $sw.ElapsedMilliseconds, $phase, (Read-Val $fc), $fs, $fm,
            (Read-Val $vdc.ExposureControl), (Read-Val $vdc.IsoSpeedControl), (Read-Val $vdc.WhiteBalanceControl), $ticks, $meta))
}
function Run-Phase([string]$phase, [double]$sec) {
    $end = $sw.ElapsedMilliseconds + $sec * 1000
    while ($sw.ElapsedMilliseconds -lt $end) { Sample $phase; Start-Sleep -Milliseconds 25 }
}
function Set-Continuous {
    $s = New-Object Windows.Media.Devices.FocusSettings
    $s.Mode = 'Continuous'
    $fc.Configure($s)
    Wait-Act ($fc.FocusAsync())
}

try {
    Run-Phase 'default' $Seconds
    if ($FocusTest -and $fc.Supported) {
        foreach ($start in $fc.Min, $fc.Max) {
            try {
                Wait-Act ($fc.SetValueAsync([uint32]$start))
                Run-Phase "manual-$start" 1.5
                Set-Continuous
                Run-Phase "auto-from-$start" 4
            } catch { $rows.Add("# focus test from $start failed: $($_.Exception.Message)") }
        }
    }
} finally {
    try { Wait-Act ($reader.StopAsync()) } catch {}
    $reader.Dispose(); $mc.Dispose()
}
[IO.File]::WriteAllLines($Out, $rows, (New-Object Text.UTF8Encoding $false))
"$($rows.Count - 3) samples -> $Out"
