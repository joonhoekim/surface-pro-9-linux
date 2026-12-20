<!-- source-blob: 121ebc461c79 -->
# surface-pro-9-linux

Intel CPU를 쓰는 Microsoft Surface Pro 9(SKU `Surface_Pro_9_2038`, 이 문서들에서는 SP9)를 위한 리눅스:
[linux-surface](https://github.com/linux-surface/linux-surface) 위에 얹는 커널 패치, 패키지, NixOS 모듈이다.[^scope]
웹사이트: <https://joonhoekim.github.io/surface-pro-9-linux/>.

기여를 환영한다([CONTRIBUTING.md](CONTRIBUTING.ko.md)).

윈도우는 지워도 된다. Surface 펌웨어 업데이트는 Windows Update로 오지만, 기기가 나온 지 여러 해가 지나 앞으로의
업데이트는 드물고 크지 않을 것으로 본다. 추가 분석이나 개발을 할 생각이면 윈도우를 남겨 두기를 권한다: 연구 문서가
윈도우를 기준으로 비교한다.

[^scope]: 이 SKU만 다룬다: Surface Pro 9 5G(ARM)나 다른 Surface 기기는 linux-surface의 몫이고, linux-surface 자체의
    패치와 패키지에 관한 이슈도 그렇다. linux-surface, Microsoft, Intel, Realtek의 일부가 아니며 그들의 보증을 받지도 않았다.

## 하드웨어 상태

이 저장소의 커널로 NixOS에서 측정했다.[^conditions] 자세한 내용: [docs/hardware-status.md](docs/hardware-status.ko.md);
시험 ID: [docs/test-results.md](docs/test-results.ko.md).

[^conditions]: 기기 한 대(i5-1235U, 16 GB, 256 GB); 패치 0001–0026을 넣은 커널 7.3.4, 펌웨어 UEFI 24.103.143과
    SAM 6.603.139. 대부분의 결과는 0001–0022를 넣은 커널에서 측정했다. 뒤의 패치는 펜의 커버 결합과 재연결(0023, 0024),
    카메라 센서의 게인 범위(0025, 0026)에만 관계된다. IR 카메라는 0029를 모듈로 올려 측정했고, 그 뒤 0001–0029와
    0001–0031로 빌드한 커널로 부팅해 측정했다.
    미확인이나 시험하지 않음은 아직 기록이 없다는 뜻이지, 그 부품이 실패한다는 뜻이 아니다.

| 하드웨어 | 판정 | 요약 | 근거 |
|---|---|---|---|
| 디스플레이 | 동작[^display-open] | 데스크톱의 VRR이 꺼져 있으면 커널 매개변수 없이 PSR1로 동작한다. VRR이 켜져 있으면 i915가 PSR을 끈 채로 둔다(측정). 배터리에서 PSR1로 120 Hz와 60 Hz 각각 5분 동안 깜빡임이 없다(관찰).[^display] 60↔120 Hz 전환이 되며, 전환할 때마다 화면이 약 1.1 s 어두워진다(측정). 밝기 키는 20단계로 2 %까지 내려가고 깜빡임이 없다(관찰) | DSP-1 통과, DSP-2 통과, DSP-3 통과 |
| 터치 | 동작[^touch-open] | `sp9-digitizerd`로 터치가 되며 Xournal++와 Rnote에서 일상적으로 쓴다(관찰). 가벼운 탭 10/10, 세 손가락 스와이프 5/5(iptsd 기본값으로는 1/10, 0/5), 펜이 호버하는 동안 손바닥에서 오는 터치 없음, 확인한 모든 복귀 뒤에 터치와 펜이 돌아옴(측정). iptsd에서 유령 터치와 ithc 오류 없음(측정)[^touch] | TOUCH-1, 2, 3, 4 통과, PEN-8 통과; [docs/digitizerd.md](docs/digitizerd.ko.md) |
| 펜(Slim Pen 2) | 동작[^pen-open] | 그리기 앱에서 필기, 측면 버튼, 지우개 끝이 된다(관찰).[^pen-daemons] 위치와 기울기가 윈도우 터치 프로세서와 일치한다(재생으로 측정);[^pen-replay] 손으로 든 기울기는 방향이 맞고 약 45°에서 39–48°로 읽힌다(측정). 꼬리 버튼은 서로 다른 키 세 개를 보낸다(측정); 수동 페어링이 된다(2/2). 기기 도우미와 함께: 그리는 동안 연속 햅틱(관찰), 커버 슬롯 본딩(측정, 12/12), 유휴 끊김 뒤 재연결(측정); 배터리 잔량을 읽는다.[^pen-helper] 지우개 끝은 연속 파형 없이 클릭 한 번만 울린다. 윈도우와 같다 | PEN-1부터 9까지 통과; [userspace/pen](userspace/pen/README.ko.md), [gaps/pen-vendor-exchange.md](docs/research/gaps/pen-vendor-exchange.ko.md) |
| 전면 카메라 | 동작 | 640x480, 720p, 1080p 요청에 프레임이 온다(측정).[^front-frames] 보라색 줄이 없고 노출이 자리 잡는다(측정; 카메라 앱에서 관찰).[^front-patches] 카메라가 스트리밍하는 동안 그쪽의 프라이버시 LED가 켜진다(관찰, 전면과 후면). 센서의 비닝 1296x972 모드는 동작하지 않으며 제공하지 않는다. 좌우 반전과 윈도우 대비 화질: 미확인; 색은 보정되지 않았다 | CAM-2 통과, CAM-7 통과, CAM-5 통과, CAM-3 실패, CAM-6 미확인 |
| 후면 카메라 | 동작 | 4K, 1080p, 720p에서 프레임이 온다(측정); 노출이 자리 잡는다.[^rear-patches] 영상이 바로 서 있고 선명하며 자동 초점이 초점을 맞춘다(관찰).[^rear-af] 렌즈 위치와 거리 사이의 눈금은 측정하지 않았다; 색은 보정되지 않았다 | CAM-1 통과, CAM-4 통과 |
| IR 카메라 | 동작, 이 저장소의 커널에서만[^ir-open] | libcamera를 통해 10비트 흑백 카메라(644×604)로 프레임이 오고 CSI-2 오류가 없다(측정). IR 조명이 어두운 방을 밝힌다(관찰).[^ir-driver] 앱은 전면 카메라를 기본으로 둔다[^ir-priority] | CAM-8 통과; [gaps/camera.md](docs/research/gaps/camera.ko.md) 차이 8 |
| 스피커 | 동작, 스피커 필터가 100 Hz–1 kHz 대역을 제한하지 않음[^speaker-limit] | 왼쪽과 오른쪽이 각각 소리를 낸다(녹음으로 측정). 이 기기의 측정으로 만든 PipeWire 필터 체인(하이패스, 3.7 kHz 왜곡 정점을 깎는 컷, 리미터)이 기본 싱크다. 이 필터로 25–100 % 볼륨에서 음악에 들리는 왜곡이 없고 좌우가 맞다(관찰)[^speaker-listen] | AUD-1 통과, AUD-2 통과; [gaps/audio.md](docs/research/gaps/audio.ko.md) G4 |
| 마이크 | 동작, 선택형 반향 제거 소스는 스피커가 재생하는 동안 가까운 쪽 목소리를 깎음 | 두 채널 모두 신호가 있고 극성이 같다(측정). +60 dB에서 클리핑되므로 기본 이득을 +30 dB로 정한다; 그 이득에서 정면의 말소리는 클리핑되지 않는다(측정). 통화용 반향 제거 소스가 있으며 기본은 아니다(측정)[^mic-calls] | AUD-3 부분, AUD-4 부분 |
| Type Cover | 동작 | 키, 터치패드, 기능 키 줄이 된다. 떼고 붙이기 6회에서 키보드와 터치패드가 매번 사라졌다 돌아왔고(측정), 붙일 때마다 동작했다(관찰).[^cover-ubuntu] 백라이트 0–3단계가 LED에 반영된다(관찰)[^cover-backlight][^cover-open] | SAM-1 통과; [docs/helper-reference.md](docs/helper-reference.ko.md) |
| 버튼, 태블릿 모드(커버를 뗀 상태) | 동작 | Type Cover를 뗀 채 전원 버튼과 볼륨 버튼이 된다(관찰). 전원 버튼이 s2idle에서 기기를 깨우고(8/8), 확인한 24번의 부팅 모두에서 버튼 장치가 등록되었다(측정).[^tablet-mode] 태블릿 모드 스위치는 커버를 떼거나 화면 뒤로 접으면 1, 붙이고 펴면 0으로 읽히며, 컴포지터가 libinput으로 이를 읽는다(측정) | SAM-3 통과, SAM-2 통과 |
| 덮개 | 동작 | 배터리에서 닫기 → 열기: 절전과 복귀 4/4, GPE 오류 없음(측정 + 관찰). 충전 중: 5/5, 커버가 닫히면 화면이 꺼지고 열면 켜진다(측정 + 관찰). 복귀할 때마다 SAM 시리얼 파서 줄이 하나 나오고 그 밖의 오류는 없다. 외부 모니터가 꽂혀 있으면 logind가 덮개를 무시한다(도킹) | PWR-2 통과 |
| 조도 센서와 방향 센서 | 동작 | 화면이 기기 방향을 따라 돈다(관찰).[^rotation] 조도 센서는 실내 조명에서 약 81 lux를 내고, 가리면 약 600 lux에서 1 lux 아래로 떨어진다(측정)[^light-polls][^auto-brightness] | SAM-7 통과, DSP-4 통과 |
| 배터리와 충전기 | 동작 | 잔량, 전력, 사이클 수, 배터리 상태, 어댑터 정격을 읽을 수 있다(측정); 45 W 어댑터로 어느 USB-C 포트에서든 충전되며, 꽂고 뽑기를 매번 따라간다(6회, 측정)[^battery] | SAM-6 통과 |
| USB-C | 동작 | 두 USB-C 포트 모두에서 외부 디스플레이가 동작한다(관찰).[^usbc-monitor] 어느 포트에서든 DP MST로 두 화면, 핫플러그 때 GPE 오류 없음, 모니터를 통한 오디오가 된다(측정 + 관찰). 충전이 되며 포트와 충전기의 PDO가 맞게 읽힌다(측정)[^usbc-open] | [PROVENANCE](kernel/PROVENANCE.ko.md) 0019; DSP-5 통과, AUD-6 통과 |
| 팬과 온도 | 동작(읽기) | 유휴에서 0 rpm, 부하에서 4745–5960 rpm, 온도 채널 11개(측정). 윈도우 뒤에 팬 하한이 남지 않는다(측정)[^fan-floor] | SAM-4 통과, SAM-5 통과, PWR-9 부분 |
| 성능 프로필 | 동작, 지속 부하에서 뒷면이 윈도우보다 뜨거움 | 커널만으로는 `low-power`만 전력을 바꾼다(측정).[^profiles-kernel] 도우미가 있으면 프로필마다 고유한 PL1/PL2/EPP가 쓰인다.[^profiles-helper] 10분 부하에서 표면 센서가 51 °C에 이른다; 윈도우는 47–48 °C에서 PL1을 낮춘다[^skin-guard] | SAM-5 통과, PWR-9 부분 |
| 절전(s2idle) | 동작, 배터리 대기 전력이 약 190 mW로 윈도우의 2–4배이며 더 얕은 S0i2.0 상태까지만 간다 | AC에서 RTC로 절전과 복귀 10/10, 배터리에서 10/10, RTC 깨우기 17/17, 오디오 재생 뒤 3/3(측정). 배터리에서 1시간: 약 190 mW, `slp_s0` 체류율 99.86 %; 윈도우: 99.8–99.9 %에서 52–102 mW(측정). 체류율은 S0i2.0에만 쌓이고 S0i3.0은 0에 머문다. 윈도우는 대기의 97–99 %를 가장 깊은 유휴 상태에서 보낸다. 절전 밖에서 화면을 끄면 패키지가 시간의 20 %를 PC10에 있다(측정). 전원 버튼으로 깨우기 8/8(측정). 종료와 재부팅이 끝까지 된다(저널의 부팅 24회, 측정 + 관찰)[^hibernation] | PWR-1 통과, PWR-3 통과, PWR-4 통과, PWR-5 통과, PWR-6 통과, PWR-7 통과, PWR-8 미확인 |
| Wi-Fi | 동작 | 5 GHz, 80 MHz 링크, 854 s 동안 beacon loss 없음, 복귀 3.3 s 뒤 다시 연결(측정). 윈도우 대비 처리량은 미확인이다 | NET-1 부분 |
| 블루투스 | 동작 | 펜이 페어링되고, 커버를 통해 본딩되고, 재연결된다(측정, 관찰). 마우스가 동작하고, 이어셋이 A2DP(AAC)로 재생하고 HFP(mSBC)로 녹음한다; 둘 다 복귀할 때마다 돌아온다(측정 + 관찰). 블루투스는 Ubuntu, Debian, Arch 실행에서도 동작했다(관찰)[^bt-open] | PEN-5, 6 통과; NET-2, AUD-5 통과 |
| 기기 도우미 | 동작 | 대부분의 기능을 기기에서 확인했다[^helper-confirmed][^helper-open] | [docs/helper-reference.md](docs/helper-reference.ko.md) |

[^display-open]: ICC 프로파일의 색은 시험하지 않았고, 이 패널에서 PSR이 전력을 아끼는지는 결론이 나지 않았다:
    화면을 켠 유휴 측정값의 흔들림이 그 차이보다 크다.

[^display]: VRR이 꺼져 있으면 정지 화면에서 패널이 자체 갱신한다(60 Hz에서 표본의 87 %). AC에서는 사용 중에 깜빡임을
    느끼지 못했다.

[^touch-open]: 예상대로 터치는 절전에서 기기를 깨우지 않는다(TOUCH-4); 윈도우가 터치로 깨어나는지는 모른다.

[^touch]: 접촉 없이 150 s, 유령 터치 없음; 절전 17회 뒤 ithc 오류 없음.

[^pen-open]: 화면 가장자리와 손바닥은 미확인이다. 펜이 호버하는 동안 손가락 터치가 가짜 펜 입력을 만들 수 있다.
    접촉·호버 수정은 이를 줄이지만 모두 없애지는 않는다([디지타이저 데몬 15장](docs/digitizerd.ko.md#15-호버-잡음과-오래된-힘-확인-횟수)).
    지운 뒤 그리기 앱 하나(Rnote)가 데몬이 지우개가 사라졌다고 알렸는데도
    지우개 커서를 계속 보일 수 있다; 이는 앱과 데스크톱의 커서 처리 문제다(Xournal++는 호버 커서를 아예 보이지 않는다).

[^pen-daemons]: iptsd와 이 저장소의 iptsd 패치로, 또는 `sp9-digitizerd`로.

[^pen-replay]: 같은 원시 캡처에 대해 윈도우 터치 프로세서와 비교: 중앙값으로 위치 0.04–0.05 mm 안, 기울기 2° 안.

[^pen-helper]: 연속 햅틱을 위해 도우미가 펜의 속도를 디지타이저에 돌려준다. 커버의 펜 슬롯에 넣은 펜의 본딩은 커널 패치
    0023을 쓰며, 펜이 커버를 통해 한 번 결합된 적이 있거나(윈도우에서 결합한 뒤 본드를 가져왔거나, 이전에 도우미로) 사용자가
    결합 접두사를 주어야 한다; 페어링 모드(꼬리 버튼을 누르고 있기)는 언제나 된다.

[^front-frames]: 1280x720: 120/120 프레임, 28.6 fps.

[^front-patches]: 패치한 libcamera 0.8.0과 패치 0025로.

[^rear-patches]: 패치 0026과 패치한 libcamera로.

[^rear-af]: 패치한 libcamera의 대비 자동 초점.

[^ir-open]: `sp9-dkms`에 없으므로 패키지 경로에는 없다. 얼굴 로그인은 시험했지만 제공하지 않는다: PAM 없이 howdy 3.0.0이
    등록 모델 세 개로 얼굴을 2/2 알아보았고(모델 하나로는 부족했다) 빈 화면이나 가린 화면을 거부했다; 위장 시험은 하지 않았고
    PAM에 연결하지 않았다.

[^ir-driver]: 검토 중인 linux-surface 풀 리퀘스트에서 손본 ST의 VD55G0 드라이버(패치 0028)에, 이 저장소의 ipu-bridge 항목,
    조명 패치, IPU6 캡처 수정(0027, 0029–0031)을 더했다. 10비트가 기본이며 8비트 출력도 제공한다.

[^ir-priority]: PipeWire 노드 우선순위: 전면 800, 후면 750, IR 700(측정).

[^speaker-limit]: 필터는 100 Hz–1 kHz를 바꾸지 않는다; 풀스케일 100 Hz 음은 원래 스피커 싱크에서 THD가 72 %다
    (측정, [gaps/audio.md](docs/research/gaps/audio.ko.md) G4).

[^speaker-listen]: 100 %에서 필터를 껐다 켜도 크게 들리는 차이는 없다; 필터가 나빠지게 하는 것은 없다(AUD-2).

[^mic-calls]: 이름은 "Microphone (echo cancelled)"이며 앱마다 고른다. 스피커가 말소리를 재생할 때 반향을 자기 잡음 바닥까지,
    원래 반향보다 약 60 dB 아래로 지운다(측정). 하지만 재생 중 가까운 쪽에서 하는 말이 거의 다 깎여서 들어온다(관찰, AUD-4).
    실제 통화는 시험하지 않았다. 윈도우는 두 마이크에 빔포밍도 적용한다; 리눅스는 하지 않는다.

[^cover-ubuntu]: `sp9-dkms`를 쓴 Ubuntu 26.04에서도 한 번 보았다. SAM HID 노드가 4개 있다.

[^cover-backlight]: 0에서 꺼지고 3에서 켜진다.

[^cover-open]: 떼고 붙이기 시험(SAM-1)에서 백라이트 키는 해 보지 않았다. 윈도우처럼 터치패드 가장자리에서 두 손가락 스크롤을
    이어 가는 것은 컴포지터에 맡긴다.

[^tablet-mode]: Surface Pro 9에는 360° 접기가 없다: 태블릿으로 쓴다는 것은 키보드를 뗀다는 뜻이다. 재부팅마다 버튼을 눌러 보지는
    않았다; 대신 24번의 부팅 저널에서 버튼 장치가 매번 등록된 것을 확인했다(SAM-3). 전원 키를 잡는 컴포지터는 누를 때 절전하는
    대신 화면을 끌 수 있다; 이는 데스크톱의 설정이다(PWR-1).

[^rotation]: `sensors.enable`(기본값)을 켜고, iio-sensor-proxy를 읽는 컴포지터에서. udev 규칙이 가속도계의 변화 감도를 0으로
    정한다. 그렇지 않으면 가만히 있는 기기가 (0, 0, 0)으로 읽힌다(측정).

[^light-polls]: sysfs 폴링 35번 중 2번이 값을 주었다. 센서 허브는 읽은 값이 바뀔 때만 리포트를 보내므로 가만히 있는 기기를
    폴링하면 0이 돌아오고, 나머지는 그래서 0으로 읽혔다; iio-sensor-proxy는 허브의 리포트에서 값을 받는다.

[^auto-brightness]: 자동 밝기는 미확인이다.

[^battery]: 80 % 충전 한도는 윈도우와 리눅스에 똑같이 적용되는 UEFI 설정이다; 도우미는 이를 읽기만 한다. 스마트 충전이 걸리면
    충전이 79 %에서 멈추고 상태는 `Not charging`으로 읽힌다(측정). 충전기에 꽂힌 채 100 %이면 상태가 `Full`이 아니라
    `Charging`으로 읽힌다(겉보기 문제). 스마트 충전으로 멈춘 상태에서 꽂으면 약 1초 동안 `Unknown`으로 읽히고 그 뒤
    `Not charging`이 된다(SAM-6).

[^usbc-monitor]: 허브가 내장된 휴대용 모니터 하나(모델 E1730A)는 화면이 나오지 않았는데, 윈도우에서도 그랬으므로 원인은 그 모니터나
    그 설정이다. 리눅스에서 i915는 모니터가 SST 모드일 때 시도한 모든 속도(RBR x4, HBR x2, HBR2 x1과 x4)에서 링크 훈련을 마쳤다.

[^usbc-open]: 미확인: 포트를 거친 USB 장치.

[^fan-floor]: 윈도우에서 부하를 건 뒤 재부팅하자 팬이 따뜻한 동안 약 3000 rpm으로 돌다가 38.8 °C에서 멈췄다. 패치 0013이 없는
    커널과는 비교하지 않았다.

[^profiles-kernel]: 6 W, 나머지 셋은 33 W.

[^profiles-helper]: 쓰인 값: 측정; 부하 비교: 하지 않음.

[^skin-guard]: 그 센서에 따라 한도를 낮추는 도우미의 표면 온도 보호는 실험 기능이며 기본으로 꺼져 있다.

[^hibernation]: 최대 절전은 구성의 선택이다: 디스크 스왑이 필요한데 시험한 구성에는 zram만 있어 시험하지 않았다(PWR-8).

[^bt-open]: 블루투스 마우스로 절전에서 기기를 깨우는 것은 동작하지 않는다(관찰).

[^helper-confirmed]: 기기에서 확인됨: 기동, 프로필별 전력 한도, 팬 요청, 배터리, 키보드 백라이트, PSR 정책, iptsd 문턱값, ICC,
    진단, 속도 피드백과 세기가 있는 펜 햅틱, 지우개 클릭, 커버 결합, 재시작 없이 `sp9-digitizerd`에 넘기는 펜 설정.

[^helper-open]: 미확인: 현재 순서로 하는 자동 결합, 죽은 본드 교체, 설정 앱의 개별 조작, 표면 온도 보호, 터치 끄기. 각 기능의
    상태는 [docs/helper-reference.md](docs/helper-reference.ko.md)에 있다.


## 설치

[기기 준비](docs/install-prepare.ko.md)부터 시작한 뒤 자신의 배포판 페이지를 따른다.
[docs/install.md](docs/install.ko.md)에 지원 세부 사항, 설치가 무엇으로 이루어지는지, 설치 뒤 확인이 있다.

| 배포판 | 안내 | 지원 |
|---|---|---|
| NixOS | [install-nixos.md](docs/install-nixos.ko.md) | 지원 |
| Ubuntu 26.04, Debian 13 | [install-debian-ubuntu.md](docs/install-debian-ubuntu.ko.md) | 지원 |
| Arch Linux | [install-arch.md](docs/install-arch.ko.md) | 동작; 가능한 범위에서 지원 |
| Ubuntu 24.04 | [install-debian-ubuntu.md](docs/install-debian-ubuntu.ko.md) | 카메라 없이 동작; 대상 아님 |
| Ubuntu 26.10, Debian testing | [install-debian-ubuntu.md](docs/install-debian-ubuntu.ko.md) | 가능한 범위에서 지원; 컨테이너에서만 시험 |
| 그 밖의 배포판 | [install-from-source.md](docs/install-from-source.ko.md) | 미확인 |

`sp9-dkms`보다 새 linux-surface 커널 릴리스는 `sp9-dkms`가 그 릴리스를 다룰 때까지 이 프로젝트의 커널 패치 없이 돈다
([커널 업데이트](docs/install.ko.md#커널-업데이트)).

## 자세한 내용이 있는 곳

| 하려는 일 | 읽을 곳 |
|---|---|
| 설치 | [docs/install.md](docs/install.ko.md), 그다음 자신의 배포판 페이지 |
| 하드웨어마다 무엇이 되는지 자세히 보기 | [docs/hardware-status.md](docs/hardware-status.ko.md); 시험은 [docs/test-plan.md](docs/test-plan.ko.md)와 [docs/test-results.md](docs/test-results.ko.md) |
| 기기 도우미, 설정 앱, 터치·펜 데몬 사용 | [docs/helper.md](docs/helper.ko.md), [docs/helper-reference.md](docs/helper-reference.ko.md), [docs/digitizerd.md](docs/digitizerd.ko.md) |
| NixOS 모듈 설정 | [docs/nixos.md](docs/nixos.ko.md) |
| 패키지 빌드나 변경 | [packaging/README.md](packaging/README.ko.md), [dkms/README.md](dkms/README.ko.md) |
| 커널 패치 검토 | [kernel/README.md](kernel/README.ko.md), [kernel/PROVENANCE.md](kernel/PROVENANCE.ko.md) |
| 윈도우가 하드웨어를 어떻게 다루는지, 리눅스가 어디서 다른지 읽기 | [docs/research/gaps/](docs/research/gaps/README.ko.md), [docs/research/control/](docs/research/control/) |
| 버전 사이에 무엇이 바뀌었는지 보기 | [CHANGELOG.md](CHANGELOG.ko.md), [docs/releasing.md](docs/releasing.ko.md) |
| 시험 결과나 변경 기여 | [CONTRIBUTING.md](CONTRIBUTING.ko.md) |

### 저장소 구성

| 경로 | 내용 |
|---|---|
| [kernel/](kernel/README.ko.md) | 패치 시리즈, 설정 조각, 각 패치의 출처([PROVENANCE.md](kernel/PROVENANCE.ko.md))[^patch-origins] |
| [dkms/](dkms/README.ko.md) | 모듈로 빌드할 수 있는 커널 패치를 linux-surface 커널용 DKMS 패키지로 |
| [packaging/](packaging/README.ko.md) | Debian, Ubuntu, Arch 패키지와 그 CI 빌드, 설치 시험, 서명된 저장소[^package-list] |
| [flake.nix](flake.nix), [nix/](nix/module.nix) | NixOS 모듈(`nixosModules.default`, 옵션 `hardware.surface-pro-9.*`)과 flake 패키지([docs/nixos.md](docs/nixos.ko.md))[^flake-packages] |
| [userspace/platform/](userspace/platform/README.ko.md) | 어느 배포판에나 쓰는 플랫폼 파일과 `install.sh`[^platform] |
| [userspace/iptsd/](userspace/iptsd/README.ko.md) | iptsd의 펜 처리(위치, 기울기, 접촉, 압력, 필터링) 패치. 프리셋이 켠다 |
| [userspace/libcamera/](userspace/libcamera/README.ko.md) | libcamera 0.8.0 패치(simple 파이프라인과 소프트웨어 ISP: 보라색 줄, 노출, 후면 자동 초점) |
| [userspace/pen/](userspace/pen/README.ko.md) | Slim Pen 2 도구 시제품: `pen-haptic`, `surface-pen-connect`, `surface-pen-feedback`, 그리고 기기에서 본 것 |
| [helper/](docs/helper.ko.md) | 기기 도우미 `sp9-helperd`와 `sp9-ctl`(D-Bus), GTK 설정 앱 `sp9-settings`, iptsd에서 파생한 터치·펜 데몬 `sp9-digitizerd`([docs/digitizerd.md](docs/digitizerd.ko.md)) |
| [tools/](tools/README.ko.md) | 리눅스와 윈도우용 수집·측정 도구 |
| [docs/](docs/install.ko.md) | 설치, 하드웨어 상태, 시험, 도우미, 그리고 조사: [gaps/](docs/research/gaps/README.ko.md)(영역별로 윈도우 기준 대비 리눅스)와 [control/](docs/research/control/)(윈도우가 각 기능을 어떻게 제어하고 리눅스에서 같은 일을 어떻게 하는지) |
| [docs/hardware.md](docs/hardware.ko.md), [docs/reference/](docs/reference/) | 윈도우에서 읽은 하드웨어 목록과 펌웨어 버전, 그 바탕이 된 장치 목록 |

[^patch-origins]: v7.3.4 + linux-surface 7.3 위에: 업스트림 백포트(0001–0006), 검토 중인 linux-surface 풀 리퀘스트의 패치
    (0007–0010, 그리고 ST의 VD55G0 드라이버인 0028), 이 저장소 자체의 패치(나머지).

[^package-list]: `sp9`, `sp9-helper`, `sp9-settings`, `sp9-digitizerd`, `sp9-platform`, `sp9-cmdline`, 키링,
    실험적인 `sp9-libcamera`.

[^flake-packages]: `kernel`, `surface-pen-tools`, `sp9-helper`, `sp9-digitizerd`, `libcamera`, `pipewire`,
    `wireplumber`.

[^platform]: iptsd 프리셋, 스피커 필터 체인, initramfs와 커널 명령줄, 선택형 코덱 핀 패치.

## 라이선스

라이선스는 파일마다 정해지며 REUSE 규약을 따른다. [LICENSE](LICENSE)에 개요가 있고,
[REUSE.toml](REUSE.toml)과 파일 안의 SPDX 헤더가 기준이며, 라이선스 본문은 [LICENSES/](LICENSES/)에, 저작자 표시와 상표는
[NOTICE](NOTICE)에 있다.

| 경로 | 라이선스 |
|---|---|
| `kernel/patches/`, `kernel/config/` | GPL-2.0-only. 패치는 리눅스 커널에 대한 변경이며 저자와 sign-off를 유지한다 |
| `helper/` | GPL-3.0-or-later. `sp9-digitizer`와 `sp9-digitizerd`는 iptsd(GPL-2.0-or-later)에서 파생했다 |
| `userspace/iptsd/` 패치 | iptsd와 같은 GPL-2.0-or-later |
| `userspace/libcamera/` 패치 | 바꾸는 libcamera 파일 각각의 라이선스: LGPL-2.1-or-later, BSD-2-Clause(셰이더 하나, 0002), CC0-1.0(빌드와 튜닝 파일) |
| `userspace/`(나머지 전부), `tools/`, `nix/`, `packaging/`, `flake.nix` | MIT |
| 문서(모든 `*.md` 파일과 `docs/`) | CC-BY-SA-4.0; 문서에 인용된 코드와 명령은 MIT로도 쓸 수 있다 |


코드와 문서는 작성자의 지시에 따라 LLM의 도움을 받아 작성했다.
