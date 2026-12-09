<!-- source-blob: abe6b466b9d3 -->
# userspace/iptsd

[iptsd](https://github.com/linux-surface/iptsd) 3.1.0을 위한 패치다. iptsd는 터치 컨트롤러의 원시 데이터를 터치스크린과 스타일러스로 바꾸는 데몬이다. 패치들은 Surface Pro 9에서 Slim Pen 2를 읽는 방식을 바꾼다: 위치, 기울기, 접촉, 압력, 측면 버튼. 모든 패치는 기본값이 iptsd 원래 동작인 설정 키를 더하고, Surface Pro 9 프리셋
[`userspace/platform/iptsd/surface-pro-9.conf`](../platform/iptsd/surface-pro-9.conf)이 쓰기로 한 것들을 켠다.

NixOS 모듈(`hardware.surface-pro-9.touch.enable`과 기본값인 `touch.daemon = "iptsd"`)이 패치를 `pkgs.iptsd`에 얹는다. 다른 배포판에서는 iptsd 3.1.0 소스에 번호 순서대로 적용한다(`patch -p1`). 접촉 임계값은 기기 도우미가 드롭인에 쓴다
([docs/helper.md](../../docs/helper.ko.md)). 윈도우와의 비교와 측정한 것은
[docs/research/gaps/pen-touch.md](../../docs/research/gaps/pen-touch.ko.md) 5절에 있다. 패치는 iptsd의 변경이므로 iptsd의 라이선스 GPL-2.0-or-later를 따른다.

Rust 데몬 `sp9-digitizerd`([docs/digitizerd.md](../../docs/digitizerd.ko.md))는 iptsd 없이 같은 처리를 한다. 이 패치들이 그 기준이다.

| 파일 | 하는 일 |
|---|---|
| `0001-zero-force-contact.patch` | 펜이 힘을 보고하지 않는 동안에도 펜 끝 신호의 세기로 닿은 것으로 본다(`[DFT] ZeroForceContact`, `ZeroForceEnter`, `ZeroForceExit`, `ZeroForceReference`). 접촉 중 압력에는 하한이 있다(`ContactMinPressure`). 기본은 전부 꺼짐이다 |
| `0002-tilted-pen-in-range-button-debounce.patch` | 펜을 많이 기울이면 가장 센 안테나의 이웃이 반대 위상이 되는데, iptsd는 그런 프레임의 위치를 버렸다: 펜이 범위를 계속 나갔다 들어왔다 했다(측정: 위치 프레임의 63 %). 이제 그런 이웃은 신호 없음으로 본다. 또 측면 버튼(또는 지우개)은 두 프레임 연속일 때만 인정한다: 전에는 범위에 들어온 첫 프레임에 한 프레임 동안 눌렸다 |
| `0003-extra-position-windows.patch` | `[DFT] ExtraPositionWindows`: 펜 위치를 프레임의 MPP v2 위치 창 둘(0x07, 0x08)에서 구해 창마다 보고한다. 초당 리포트가 67번에서 133번이 되고, 기울인 펜에서 0x06 창이 갖던 최대 1.7 mm의 어긋남이 없어진다(재생으로 측정). 기본은 꺼짐이고 프리셋이 켠다 |
| `0004-antenna-mapping.patch` | 안테나 번호를 패널의 실제 안테나 간격과 첫 안테나 위치로 화면에 사상한다(`AntennaPitchX/Y`, `AntennaOriginX/Y`). 전에는 가장자리로 갈수록 위치가 가로 0.44 mm, 세로 0.94 mm까지 어긋났다 |
| `0005-mpp2-tilt.patch` | MPP v2 위치 창에서 펜 끝과 링 사이 거리로 기울기를 구한다(`Mpp2TiltDistance`, `TiltSmoothing`, `TiltWhileHovering`). 전에는 기울기가 2–3배 크게 나오고 표본마다 3–10° 떨렸다 |
| `0006-tilt-offset.patch` | 기울인 펜의 위치 보정(`TiltOffsetLinear/Quadratic`) |
| `0007-centroid.patch` | 축마다 위치를 세 안테나의 가중 중심으로 구할 수 있다(`PositionCentroidX/Y`) |
| `0008-axis-resolution.patch` | 0.01 mm 단위의 스타일러스 축(`[Stylus] AxisResolution`) |
| `0009-jitter-lock.patch` | 가만히 있는 펜의 좌표를 붙잡아 둔다(`JitterRadius`, `JitterCount`) |
| `0010-ink-filter.patch` | 잉크용 칼만 필터(`InkFilter`). 거칠기가 절반이 되고 선이 0.16–0.24 mm 늦는다. 프리셋은 끈 채로 둔다 |
| `0011-button-tone.patch` | 버튼 창에서 다른 톤이 더 세면 버튼이 아니다(`ButtonToneRatio`) |
| `0012-force-tone-contact.patch` | 접촉을 모든 위치 창의 힘 톤으로 판정하고(`ForceToneContact`), 힘 없는 접촉의 시작, 끝, 잠금 조건을 둔다(`ZeroForceStartSamples`, `ZeroForceStrokeLevel`, `ZeroForceLockoutPressure/Samples`) |
| `0013-mpp2-pressure-decode.patch` | 압력을 펜의 톤과 디지털 비트로 디코드한다(`Mpp2PressureDecode`). 전에는 약한 압력이 약 1.8배 높게 나왔다 |
| `0014-pressure-ramp-zero-force-pressure.patch` | 한 프레임의 두 표본을 반 걸음으로 잇고(`PressureRamp`), 힘 없는 접촉의 압력은 최근 획이 시작된 압력을 따른다(`ZeroForcePressure`) |
| `0015-cell-correction.patch` | 안테나 사이를 세 안테나로 보간하면 안테나 칸마다 되풀이되는 오차가 남아 느린 대각선이 물결친다(기울인 펜에서 0.45 mm까지). 두 축 모두 가중 중심을 쓰고, 펜 끝 신호의 세기에 따라 달라지는 그 오차를 뺀다(`TipSignalReference`, `CellCorrection*`). 신호가 약한 높은 호버에서는 보간이 포물선으로 넘어간다(`CentroidFadeMin/Max`). 더해지는 지연은 없다 |
| `0016-zero-force-stroke-sum.patch` | 약하게 누른 펜은 획 안에서 최대 약 0.2 s 동안 힘을 보고하지 않는데, 그러면 획이 끊겼다. 이제 힘이 있었던 획은 세 안테나 진폭의 합이 힘이 있을 때 수준의 `ZeroForceStrokeLevel`배 위에 있는 동안 이어진다(`ZeroForceStrokeSum`). 전의 신호 세기 척도(보간한 피크의 에너지)는 기울인 펜의 한 획 안에서 1.0–3.2배로 달라졌다 |
| `0017-mpp2-button-purity.patch` | 펜이 범위에 들어오는 동안 몇 프레임은 이진 창의 두 행 모두에 신호가 있고, 그것이 측면 버튼으로 읽혔다. 센 행이 약한 행의 `Mpp2ButtonPurity`배가 안 되는 창은 판정하지 않는다 |

0004–0017의 수치는 이 기기의 원시 프레임 캡처를 재생해 잰 것이고, 각 패치의 머리말에 적혀 있다. 기기에서 본 것은 [docs/test-results.md](../../docs/test-results.ko.md)(PEN-1, PEN-3,
PEN-4)와 [docs/hardware-status.md](../../docs/hardware-status.ko.md)에 있다.
