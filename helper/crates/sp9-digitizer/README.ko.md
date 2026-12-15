<!-- source-blob: 45cb4e0ec2cf -->
# sp9-digitizer

Surface Pro 9(Intel, `045E:0C52`) 디지타이저의 터치·펜 처리다. 원시 리포트 파서, 정전용량 이미지에서의 접촉 검출,
DFT 창을 다루는 펜 파이프라인, 두 가상 입력 장치의 evdev 이벤트가 들어 있다. I/O는 없다. `sp9-digitizerd`가 이것을
hidraw와 uinput에 잇는다. 설계, 검증, 알려진 결함 목록은
[docs/digitizerd.md](../../../docs/digitizerd.ko.md)에 있다.

## 출처

처리는 [iptsd](https://github.com/linux-surface/iptsd) 3.1.0
(GPL-2.0-or-later, Copyright (C) the iptsd authors)에 이 저장소의 펜 패치(`userspace/iptsd`)를 얹은 것에서 왔고,
이 기기 하나와 그 설정에 맞춰 다시 썼다. iptsd에서 온 파일은 머리말에 원래의 소스 파일을 적는다. 이 크레이트는
GPL-3.0-or-later로 배포하며, 이는 iptsd 라이선스의 "or later"가 허용한다.

이식은 패치된 iptsd와 비트 단위로 대조했다. 기기의 캡처를 재생해 내보낸 이벤트를 하나하나 C++ 코드의 덤프와
비교했다. 그 코드에서 찾은 결함은 그 뒤 여기서 고쳤으므로, 해당하는 곳에서는 지금 출력이 일부러 다르다. 비교는
시험 `sp9-digitizerd/tests/golden.rs`다. 캡처와 기준 덤프는 저장소에 없고, `SP9_CAPTURE_DIR`와 `SP9_GOLDEN_DIR`가
그 위치를 가리키지 않으면 시험은 건너뛴다.
