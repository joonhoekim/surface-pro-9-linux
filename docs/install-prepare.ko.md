<!-- source-blob: ab6bb5503f9d -->
# 기기 준비

어느 배포판이든 [윈도우를 준비한 뒤](#1-윈도우-준비) [UEFI를 설정한다](#2-uefi-설정).
리눅스 파티션을 암호화할 계획이면 [디스크 암호화](#3-디스크-암호화)도 읽는다.
준비를 마치면 [배포판별 설치 안내](install.ko.md#지원)로 넘어간다.

일반적인 조언(파티션 나누기, Secure Boot, 듀얼 부트)은 linux-surface 위키의
[Installation and Setup](https://github.com/linux-surface/linux-surface/wiki/Installation-and-Setup)에 있다. 시험 기기에서
한 번도 해 보지 않은 단계는 **시험하지 않음**으로 표시했다([목록](#이-페이지에서-시험하지-않은-부분)).

## 시작하기 전에

- USB-C 허브나 어댑터, 설치 프로그램용 USB 메모리, **USB 키보드**.[^cover-keyboard]
- 충전기. 기기에서 이 저장소의 커널을 빌드하는 데 약 1.5시간이 걸리고, 전원을 연결한 채 돌려야 한다.[^build-time]
- 윈도우에서 대기 중인 펌웨어 업데이트를 먼저 설치한다(설정 → Windows Update, 선택적 업데이트 포함).
  그 뒤에는 윈도우를 지워도 된다. 추가 분석이나 개발을 할 생각이면 남겨 둔다.

[^cover-keyboard]: Type Cover 키보드가 설치 프로그램과 부팅 메뉴에서 동작하는지는 미확인이다.

[^build-time]: NixOS 경로와 소스 경로는 커널을 빌드한다. 패키지 경로는 linux-surface가 미리 빌드한
    커널을 쓴다.

## 1. 윈도우 준비

아래 단계는 디스크를 바꾼다. 파티션 줄이기는 중단되거나 잘못되면 데이터를 잃을 수 있고,
이 안내의 어떤 것도 그것을 되돌릴 수 없다.

1. **먼저 백업한다.** 남기고 싶은 것을 모두 기기 밖으로 복사한다. 무엇이든 바꾸기 전에 BitLocker 복구 키를
   적어 둔다.[^recovery-key] 복호화가 끝나기 전까지는 UEFI 설정을 바꾸면 윈도우가 이 키를 물을 수
   있다.
2. **시험하지 않은 예방책**: 두 번째 USB 메모리에 윈도우 복구 드라이브(`RecoveryDrive.exe`)를 만들고,
   EFI 시스템 파티션의 내용을 어딘가에 복사해 둔다(`mountvol S: /s`, 그다음 `S:\EFI` 복사). 그러면
   파티션 작업이나 부트 로더 설치가 잘못되었을 때 윈도우를 고칠 수 있다.
3. **BitLocker / 장치 암호화를 끄고** 복호화가 끝날 때까지 기다린다: 관리자
   터미널에서 `manage-bde -status C:`가 `Fully Decrypted`를 보고해야 한다.[^bitlocker]
4. **최대 절전과 빠른 시작을 끈다**: `powercfg /h off`(관리자). 이렇게 하면 윈도우가 종료할 때
   NTFS 볼륨을 깨끗이 닫는데, 리눅스 도구는 그래야 볼륨을 건드린다. 최대 절전이 없으므로
   윈도우를 오래 대기 상태로 두지 말고 종료한다.
5. **C:를 줄여** 그 뒤에 빈 공간을 만든다. 윈도우 자체의 줄이기(디스크 관리, `Resize-Partition`)는
   옮길 수 없는 마지막 파일에서 멈추므로, C:가 내용보다 훨씬 크게 남을 수 있다.[^shrink-limit] 그 한계 아래로
   가려면 라이브 리눅스 세션에서 GParted(`ntfsresize`)를 쓴다: MFT도 옮긴다.[^gparted] 그 전에
   `chkdsk C:`를 실행하고 **종료**한다(다시 시작이 아니다). 그 밖에는 아무것도 바꾸지 않는다: EFI 시스템 파티션,
   MSR 파티션, 복구 파티션은 제자리에 두고, 빈 공간에는 아직 아무것도 만들지 않는다.

공간의 크기는 사용자가 정한다. 기기에서 커널을 빌드한다면(NixOS, 소스에서) 시스템에 더해 커널 빌드 트리를
위한 공간을 남긴다. 그 트리에 필요한 크기는 측정하지 않았다.

[^recovery-key]: 관리자 터미널에서 `manage-bde -protectors -get C:`가 이를 출력하고(48자리
    "Numerical Password"), Microsoft 계정으로 로그인한 기기는 그 계정에도 보관한다.

[^bitlocker]: 시험 기기에서는 그랬다. BitLocker가 켜져 있으면 Secure Boot를 바꿀 때 윈도우가
    복구 키를 묻는다. 리눅스 도구는 암호화된 NTFS 볼륨의 크기도 바꿀 수 없다. 이는 일반적인 지식이고
    이 기기에서 해 보지는 않았다.

[^shrink-limit]: 시험 기기에서는 NTFS 메타데이터 `$Mft::$BITMAP`이 한계를 정했고, 이벤트 259에 보고되었다.

[^gparted]: 시험 기기에서는 Ventoy USB 메모리로 시작한 Ubuntu 라이브 세션에서 GParted로 마지막 줄이기를
    했다.

### 하드웨어 시계

윈도우는 하드웨어 시계를 지역 시간으로 두고 리눅스는 UTC를 기대한다. 한쪽을 바꾸지 않으면, 부팅할 때마다
NTP가 바로잡을 때까지 시계가 시간대 차이만큼 어긋난다.[^clock-measured] 흔한 두 가지 해결책은
윈도우 레지스트리 값 `RealTimeIsUniversal`, 또는 리눅스 쪽에서 시계를 지역 시간으로 두는 것이다(NixOS에서는
`time.hardwareClockInLocalTime = true`). 둘 중 하나만 쓴다. **시험하지 않음**.[^clock-untested]

[^clock-measured]: 시험 기기에서 네 번의 부팅으로 측정했다. 거기서는 어느 쪽도 바꾸지 않았다.

[^clock-untested]: 시험 기기에서는 어느 해결책도 적용하지 않았다. 펌웨어가 부팅 때 시계를 다시 채울 수
    있으므로 윈도우 쪽 설정만으로 충분한지는 미확인이다(추정).

## 2. UEFI 설정

Surface UEFI에 들어가기: 기기가 꺼진 상태에서 **볼륨 올림**을 누르고 있다가 전원 버튼을 눌렀다 떼고,
UEFI 화면이 나타나면 볼륨 올림을 뗀다.

| 설정 | 값 | 참고 |
|---|---|---|
| Security → Secure Boot → Change configuration | "None" | NixOS와 소스 경로에 필요하다. 그 부트 로더와 커널은 서명되어 있지 않다.[^secure-boot-state] 패키지 경로는 원칙적으로 켜 둔 채 둘 수 있다[^secure-boot-packaged] |
| Secure Core | 끔 | 켜져 있으면 펌웨어가 USB 부팅을 시도하지 않는다.[^secure-core] |
| Boot configuration → Enable Boot from USB devices | 켬 | |
| Boot configuration → 부팅 구성 잠금(있다면) | 끔 | 켜져 있으면 `bootctl`이 EFI 변수를 쓸 수 없다.[^boot-lock] |
| TPM | 바꾸지 않음 | |

이름은 UEFI 24.103.143의 것이고 다른 펌웨어 버전에서는 다를 수 있다. Secure Boot를 바꾼 뒤에는
윈도우를 한 번 부팅해 여전히 시작되는지 본다.

USB로 부팅하기: 기기가 꺼진 상태에서 **볼륨 내림**을 누르고 있다가 전원 버튼을 짧게 누른다. 그러면 기기가
USB 메모리에서 시작한다.[^ventoy]

[^ventoy]: 시험 기기는 이 방법으로 Ventoy USB 메모리에서 시작했다.

[^secure-boot-state]: NixOS 구성에서 확인됨: `bootctl status`가 `Secure Boot: disabled (setup)`를 보고한다.

[^secure-boot-packaged]: Debian과 Ubuntu에서는 linux-surface의 키(커널용)와 기기에서 만든 DKMS 키
    (모듈용)를 MokManager로 등록한다
    ([Debian과 Ubuntu](install-debian-ubuntu.ko.md#4-커널-모듈sp9-dkms과-secure-boot)). Arch:
    [그 페이지](install-arch.ko.md#4-커널-모듈sp9-dkms과-secure-boot). 기기에서 한 모든 실행은 Secure
    Boot를 끈 상태였으므로, 어느 것에서든 Secure Boot는 미확인이다.

[^secure-core]: linux-surface 위키에서 온 것이다. 시험 기기에서는 껐다.

[^boot-lock]: linux-surface 위키에서 온 것이다. 시험 기기에 대해서는 기록하지 않았다.

## 3. 디스크 암호화

여기서 시험한 설치는 모두 암호화하지 않았다. 루트 파일 시스템을 암호화하면 루트 파일 시스템이
마운트되기 전에 암호를 입력하므로, Type Cover 키보드가 initramfs에서 동작해야 한다. linux-surface
위키([Disk-Encryption](https://github.com/linux-surface/linux-surface/wiki/Disk-Encryption))가 initramfs에
들어 있어야 하는 모듈을 나열한다.[^luks-modules] 그 목록으로 충분한지는 미확인이다. USB 키보드를
연결해 둔다. 각 배포판 페이지에 그 배포판의 initramfs 생성기가 목록을 어디서 읽는지 적혀 있다.

[^luks-modules]: `surface_aggregator`, `surface_aggregator_registry`, `surface_aggregator_hub`,
    `surface_hid_core`, `surface_hid`, `8250_dw`, `intel_lpss`, `intel_lpss_pci`, `pinctrl_tigerlake`.

## 이 페이지에서 시험하지 않은 부분

1. 복구 드라이브와 EFI 시스템 파티션의 복사본.
2. 하드웨어 시계의 두 해결책.
3. UEFI의 부팅 구성 잠금 상태.
4. 설치 프로그램과 부팅 메뉴에서의 Type Cover 키보드.
5. 디스크 암호화와 그에 필요한 initramfs 모듈 목록.

준비가 끝나면 [배포판별 설치 안내](install.ko.md#지원)를 따른다.
