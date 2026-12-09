<!-- source-blob: 27c28ff8d057 -->
# 보안 정책

## 취약점 보고

보안 문제는 공개 이슈가 아니라 GitHub의
[private vulnerability reporting](https://github.com/joonhoekim/surface-pro-9-linux/security/advisories/new)(Security, Report a vulnerability)으로 비공개로
보고한다. 무엇이 영향을 받는지(파일과 커밋), 어떻게 재현하는지, 공격자가 무엇을 얻는지 적는다. 이 프로젝트는 한 사람이
운영한다: 답은 대략 2주 안에 온다고 보면 된다. 수정은 `main`에 들어간다; 릴리스 브랜치는 없다.

## 권한을 가지고 도는 것

이 프로젝트가 시스템에 더하는 공격 표면이다. 이 가운데 어느 것에 관한 보고든 범위 안이다.

- **`sp9-helperd`**(`helper/`), 기기 도우미. root로 돌며 시스템 버스 이름
  `io.github.joonhoekim.OpenDeviceHelper1`을 가진다. 버스 정책은 모든 로컬 사용자가 이를 호출하게 허용한다; 무언가를 바꾸는
  메서드는 모두 호출자의 버스 이름을 주체로 삼아 polkit에 13개 동작 `io.github.joonhoekim.opendevicehelper.sp9.*` 중 하나를
  묻는다. 프로필별 전력 한도, 표면 온도 보호, 스마트 충전, 패널 ICC 프로파일, 키보드 백라이트, 터치와 펜 설정을 바꾸는 것과
  진단 실행은 활성 로컬 세션의 사용자에게 비밀번호 없이 허용된다; 설정 다시 읽기, 팬 요청, 패널 자체 갱신(PSR) 정책, 펜 결합은
  관리자가 필요하다(`auth_admin_keep`); 비활성 세션과 원격 세션은 아무것도 얻지 못한다. 동작이 요구하는 인가 없이 무언가를
  바꾸는 메서드에 닿는 길은 취약점이다.
  - `/sys`(RAPL 전력 한도, EPP, `platform_profile`, 입력 억제, PSR용 debugfs), `/etc/sp9`, `/var/lib/sp9`,
    `/etc/iptsd.d`, `/run/lock`에 쓴다. 유닛에는 그 경로들을 쓸 수 있게 한 `ProtectSystem=strict`, `ProtectHome`,
    `PrivateTmp`가 있고, capability나 장치 제한은 없다: `/dev/surface/aggregator`, hidraw 노드, 블루투스 관리 소켓과 raw HCI
    소켓을 열고, D-Bus로 BlueZ와 통신하며, EFI 변수를 읽는다.
  - 진단은 `tools/linux/post-install-check.sh`(bash)를 root로 실행하고, ICC 프로파일은 `tools/sdc-blob.py`(python3)를
    root로 실행한다. 둘 다 도우미의 데이터 디렉터리에서 실행하며, 진단 압축 파일은 호출자에게 넘겨진다. 확인 스크립트는 MAC
    주소, UUID, 시리얼 줄을 패턴으로 가리는데, 이는 설계상의 한계다: 예상하지 못한 형식의 식별자는 통과할 수 있다. 확인
    스크립트가 가려야 할 것이 새는 경우는 범위 안이다.
  - `--no-polkit`, `--session`, `--fake`는 사설 버스에서 하는 시험용이다. 데몬을 `--no-polkit`으로 시작하는 패키지 유닛은
    버그다.
- **`sp9-digitizerd`**(`helper/crates/sp9-digitizerd/`), 터치·펜 데몬. root로 돌며 디지타이저의 hidraw 노드를 읽고
  `/dev/uinput`으로 가상 터치·펜 장치를 만든다. 시스템 버스 이름 `io.github.joonhoekim.Sp9Digitizer1`은 누구나 속성을 읽고,
  인트로스펙트하고, `Diagnostics.GetConfig`를 호출하게 한다; setter는 root만 호출할 수 있으므로(버스 정책이 그렇게 정하고 각
  setter가 호출자의 uid를 다시 확인한다), 사용자는 `sp9-helperd`와 polkit을 거쳐 설정을 바꾼다. 유닛은 강화되어 있다
  (capability 없음, `/dev/uinput`과 hidraw만 허용한 `DevicePolicy=closed`, 네트워크 없음, `SystemCallFilter=@system-service`).
  세션에 주입된 입력이나 조작된 디지타이저 리포트로 인한 충돌은 범위 안이다.
- **D-Bus와 polkit 정책**(`helper/data/*.conf`, `helper/data/*.policy`): `helper/install.sh`나 NixOS 모듈이 설치한
  그대로.
- **systemd 유닛**: `sp9-helperd.service`, `sp9-digitizerd.service`, 그리고 `userspace/pen/systemd/`의 펜 도구 유닛.
  `ProtectSystem=strict`로 root로 돈다.
- **udev 규칙**: `userspace/platform/udev/rules.d/`에는 규칙이 하나 있으며, 가속도계의 센서 속성을 쓰고 장치 접근 권한은
  주지 않는다. 사용자에게 장치 접근 권한을 주는 규칙은 범위 안이다.
- **설치 스크립트**: `userspace/platform/install.sh`와 `helper/install.sh`는 root로 돌며 커널 명령줄과 initramfs 설정을
  포함해 `/etc`와 `/usr/local`에 쓴다. 거기서 경로나 임시 파일을 안전하지 않게 다루는 것은 범위 안이다.
- **NixOS 모듈**(`nix/`): 그것이 설치하고 켜는 것에 대해.
- **패키지**(`packaging/`): 메인테이너 스크립트(`sp9-cmdline`은 `update-grub`을 실행하고, `sp9-helper`는 purge 때 실행 중
  파일을 지우며, `sp9-keyring`은 `pacman-key --populate`를 실행한다), `sp9-platform`의 pacman 훅(`mkinitcpio -P`
  실행), 그리고 패키지가 설치하고 켜는 유닛, 규칙, 정책. `sp9-libcamera`는 자체 PipeWire 플러그인과 libcamera를 모든
  사용자의 WirePlumber에 넣는다.
- **패키지 저장소와 릴리스 워크플로**(`.github/workflows/packages.yml`, `pages.yml`): 이 저장소의 태그된 커밋에서 빌드되지
  않은 패키지가 서명되거나 공개되게 하는 길은 범위 안이다.

커널 패치는 기기의 펌웨어와 통신하는 드라이버(Surface Aggregator Module, 터치 컨트롤러, 카메라의 전원 제어, 블루투스
페어링)를 바꾼다. 이 저장소의 패치 가운데 하나에 있는 메모리 안전성이나 권한 문제는 범위 안이다; linux-surface 시리즈와
업스트림 코드는 아래를 본다.

## 패키지 서명

GitHub Pages의 apt와 pacman 저장소, 그리고 각 릴리스의 `SHA256SUMS`는 OpenPGP 키 하나로 서명한다:

    Fingerprint: CB98 481D 6B44 CF00 41E3 0327 6E63 5872 1157 CCCC

공개 키는 [packaging/keyring/sp9-archive-keyring.asc](packaging/keyring/README.ko.md)이고, 설치하고 나면 패키지
`sp9-archive-keyring`(apt)과 `sp9-keyring`(pacman)이다. 사용자가 무엇을 왜 신뢰하는지:

- **키.** 인증만 하며 메인테이너가 오프라인으로 보관하는 Ed25519 기본 키와, 2년 뒤 만료되는 Ed25519 서명 서브키. CI에는
  서브키만 있으며, 저장소 시크릿 `SP9_REPO_SIGNING_KEY`로서 Packages 워크플로의 publish 작업만 읽을 수 있고, 이 작업은
  푸시된 태그 `v*`에 대해서만 돈다. 유출된 서브키는 기본 키로 폐기하고 키링 패키지 업데이트로 교체한다
  ([docs/releasing.md](docs/releasing.ko.md)).
- **무엇이 서명되는가.** apt: 모든 suite의 `InRelease`와 `Release.gpg`; 패키지 파일은 그 안의 해시가 보증한다. pacman:
  모든 패키지(`.sig`)와 데이터베이스 `sp9.db`. 사용자는 키를 고정한다: apt는 이 저장소에만 `Signed-By`로(키가 apt의 전역
  키링에 추가되지 않으므로 다른 저장소를 보증할 수 없다), pacman은 이 키에 대한 로컬 서명(`pacman-key --lsign-key`)으로.
- **무엇을 증명하는가.** 파일이 이 저장소의 릴리스 워크플로가 태그로부터, 배포판의 공식 컨테이너 안에서 빌드해 만든 것이라는
  점. GitHub의 계정과 Actions 보안 이상을 증명하지는 않는다: 이 저장소에 태그를 푸시할 수 있는 사람은 누구든 패키지에 서명을
  받을 수 있다. 첫 키 내려받기는 첫 사용 시 신뢰(trust on first use)다; git 히스토리에 있는 위의 지문을 `gpg --show-keys`가
  출력하는 것과 비교한다.
- **패키지가 실행 중에 하는 일.** 이 프로젝트의 어떤 것도 무언가를 내려받거나 설치하지 않는다: 업데이트는 apt나 pacman과
  그 서명 확인을 통해서만 온다. `sp9-helperd`는 패키지 데이터베이스를 읽어 설치된 버전을 알린다; 네트워크 연결은 열지 않는다.
- **linux-surface.** 그 커널, iptsd, Secure Boot 키는 linux-surface의 저장소와 키에서 오며, 이 프로젝트는 그것을
  제어하지도 다시 서명하지도 않는다.

## 범위 밖

업스트림 리눅스 커널, linux-surface 패치 시리즈와 패키지, 이 저장소의 패치를 뺀 iptsd와 libcamera, 기기의 펌웨어(UEFI,
SAM, 터치, PD 컨트롤러), 배포판 자체의 패키지. 이것들은 각각의 메인테이너에게 보고한다. 잠금이 풀린 기기에 물리적으로 접근할
수 있는 사람은 이 프로젝트가 막을 수 있는 범위 밖이다.

## DKMS 모듈(`sp9-dkms`, `sp9-dkms-bluetooth`)

Debian, Ubuntu, Arch에서는 커널 패치가 DKMS 패키지로 올 수 있다([dkms/](dkms/README.ko.md)). 그것이 신뢰에 대해 뜻하는 것:

- **커널 안에서 돈다.** 패키지는 소스를 `/usr/src`에 넣고, dkms가 사용자의 컴퓨터에서 root로, 설치된 모든 linux-surface
  커널에 대해 이를 컴파일해 결과를 `updates/dkms`에 설치하며, 거기서 같은 이름의 기본 모듈을 대체한다. 패키지를 신뢰한다는
  것은 이 저장소의 패치를 커널 코드로서, 그리고 그것을 적용한 생성기를 신뢰한다는 뜻이다; 패키지 저장소의 서명은 빌드된
  모듈이 아니라 소스를 보증한다.
- **무엇을 담는가.** 대상 커널 자체 파일의 사본(각 linux-surface 릴리스를 고정된 입력에서 다시 만든다: kernel.org tarball의
  sha256, linux-surface 커밋, `dkms/targets.tsv`의 Arch 패치 sha256)에 `kernel/patches/`와 `dkms/patches/`의 패치를
  적용한 것; 패키지의 `SOURCES`가 모든 파일의 base 해시와 패치를 나열한다. 모듈은 그것을 생성한 커널 릴리스에 대해서만
  빌드되므로(`BUILD_EXCLUSIVE_KERNEL`), 더 새로운 stable이나 linux-surface 수정을 오래된 사본으로 대체하는 일이 없다;
  다른 릴리스에서는 기본 모듈이 그대로 남는다. `sp9-dkms-bluetooth`는 블루투스 코어 전체를 대체하는데, 모든 블루투스 장치와
  블루투스 소켓을 가진 모든 로컬 프로세스가 여기와 통신한다: 펜의 커버 결합이 필요할 때만 설치한다.
- **서명 키.** Secure Boot에서 dkms는 컴퓨터에서 생성한 키(Ubuntu에서는 `/var/lib/shim-signed/mok/MOK.priv`, Debian과
  Arch에서는 `/var/lib/dkms/mok.key`)로 모듈에 서명하며, 사용자는 이 키를 MOK로 등록한다. 등록하고 나면 커널은 그 키로
  서명된 어떤 모듈이든 받아들인다: 디스크에 있는 root가 읽을 수 있는 개인 키 자료가 Secure Boot 아래에서 커널 코드를 올리는
  수단이 된다. 이는 모든 DKMS 패키지가 동작하는 방식이며, 이 프로젝트에만 해당하는 것이 아니다. DKMS를 더 이상 쓰지 않으면
  MOK 목록에서 키를 지운다(`mokutil --delete`).
- **범위 안:** 메모리 안전성이나 권한 문제를 들여오는 패치나 DKMS 전용 조정, 대상 릴리스 자체의 파일이 아닌 파일(또는 잘못된
  릴리스에 맞춘 변형)을 내보내는 생성기 버그, 패키지 스크립트. dkms 도구, shim, linux-surface의 커널은 범위 밖이다(위 참고).
