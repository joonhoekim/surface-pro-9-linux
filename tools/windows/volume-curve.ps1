# SPDX-License-Identifier: MIT
# Copyright (C) 2026 Joonhoe Kim
# Read the volume scale (slider % -> dB) of the default playback device.
# Moves the slider from 0 to 100 % while reading the dB value of IAudioEndpointVolume, then restores it. Plays no sound.
# Usage: powershell -ExecutionPolicy Bypass -File tools\windows\volume-curve.ps1 [-Step 1] [-Out hw\windows\audio-volume-curve.txt]
param([int]$Step = 1, [string]$Out)

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;

[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumerator {}

[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator {
    int EnumAudioEndpoints(int flow, int mask, out IntPtr devices);
    int GetDefaultAudioEndpoint(int flow, int role, out IMMDevice device);
}

[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice {
    int Activate(ref Guid iid, int clsctx, IntPtr activationParams, [MarshalAs(UnmanagedType.IUnknown)] out object iface);
    int OpenPropertyStore(int access, out IPropertyStore store);
    int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id);
    int GetState(out int state);
}

[StructLayout(LayoutKind.Sequential)] struct PROPERTYKEY { public Guid fmtid; public int pid; }
[StructLayout(LayoutKind.Sequential)] struct PROPVARIANT { public short vt; short r1, r2, r3; public IntPtr p; IntPtr p2; }

[Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IPropertyStore {
    int GetCount(out int count);
    int GetAt(int i, out PROPERTYKEY key);
    int GetValue(ref PROPERTYKEY key, out PROPVARIANT value);
}

[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioEndpointVolume {
    int RegisterControlChangeNotify(IntPtr n);
    int UnregisterControlChangeNotify(IntPtr n);
    int GetChannelCount(out int count);
    int SetMasterVolumeLevel(float db, ref Guid ctx);
    int SetMasterVolumeLevelScalar(float level, ref Guid ctx);
    int GetMasterVolumeLevel(out float db);
    int GetMasterVolumeLevelScalar(out float level);
    int SetChannelVolumeLevel(int ch, float db, ref Guid ctx);
    int SetChannelVolumeLevelScalar(int ch, float level, ref Guid ctx);
    int GetChannelVolumeLevel(int ch, out float db);
    int GetChannelVolumeLevelScalar(int ch, out float level);
    int SetMute(bool mute, ref Guid ctx);
    int GetMute(out bool mute);
    int GetVolumeStepInfo(out int step, out int count);
    int VolumeStepUp(ref Guid ctx);
    int VolumeStepDown(ref Guid ctx);
    int QueryHardwareSupport(out int mask);
    int GetVolumeRange(out float min, out float max, out float inc);
}

public static class VolumeCurve {
    public static string Run(int step) {
        var sb = new StringBuilder();
        var en = (IMMDeviceEnumerator)new MMDeviceEnumerator();
        IMMDevice dev;
        Marshal.ThrowExceptionForHR(en.GetDefaultAudioEndpoint(0, 1, out dev));
        IPropertyStore ps;
        dev.OpenPropertyStore(0, out ps);
        var name = new PROPERTYKEY { fmtid = new Guid("a45c254e-df1c-4efd-8020-67d146a850e0"), pid = 14 };
        PROPVARIANT v;
        if (ps.GetValue(ref name, out v) == 0 && v.vt == 31) sb.AppendLine("endpoint: " + Marshal.PtrToStringUni(v.p));
        var iid = typeof(IAudioEndpointVolume).GUID;
        object o;
        Marshal.ThrowExceptionForHR(dev.Activate(ref iid, 23, IntPtr.Zero, out o));
        var vol = (IAudioEndpointVolume)o;
        float min, max, inc; vol.GetVolumeRange(out min, out max, out inc);
        int cur, count; vol.GetVolumeStepInfo(out cur, out count);
        int hw; vol.QueryHardwareSupport(out hw);
        int ch; vol.GetChannelCount(out ch);
        sb.AppendLine(String.Format("range_db: {0:F2} .. {1:F2}, increment {2:F4}", min, max, inc));
        sb.AppendLine(String.Format("steps: {0} (current {1}), channels {2}, hardware_support 0x{3:x}", count, cur, ch, hw));
        float saved; vol.GetMasterVolumeLevelScalar(out saved);
        bool mute; vol.GetMute(out mute);
        var ctx = Guid.Empty;
        sb.AppendLine("percent\tscalar_read\tdb");
        try {
            for (int p = 0; p <= 100; p += step) {
                vol.SetMasterVolumeLevelScalar(p / 100f, ref ctx);
                float s, db; vol.GetMasterVolumeLevelScalar(out s); vol.GetMasterVolumeLevel(out db);
                sb.AppendLine(String.Format("{0}\t{1:F4}\t{2:F2}", p, s, db));
            }
        } finally {
            vol.SetMasterVolumeLevelScalar(saved, ref ctx);
            vol.SetMute(mute, ref ctx);
        }
        return sb.ToString();
    }
}
'@

$text = [VolumeCurve]::Run($Step)
if ($Out) { $text | Out-File -Encoding utf8 $Out }
$text
