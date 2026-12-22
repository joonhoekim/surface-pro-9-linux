<!-- source-blob: b4f282016be8 -->
# dkms/

이 저장소의 커널 패치를 linux-surface 패키지 커널 위의 DKMS 모듈로 만든 것이다. Debian/Ubuntu와 Arch용이다.
패키지는 두 개다.

| 패키지 | dkms 모듈 | 대체하는 것 |
|---|---|---|
| `sp9-dkms` | `sp9` | linux-surface 커널의 모듈 최대 열한 개(아래 표) |
| `sp9-dkms-bluetooth` | `sp9-bluetooth` | `bluetooth.ko`, 실행 중인 커널 릴리스와 정확히 같은 소스에서만 빌드한다 |

모듈은 `/lib/modules/<release>/updates/dkms/`에 들어간다. depmod은 이곳을 `kernel/`보다 먼저 찾으므로, 커널
패키지를 건드리지 않고 같은 이름의 기본 모듈을 대체한다. 여기 있는 것은 어느 것도 커널을 대체하지 않는다. 패키지가
없으면(또는 패키지가 다루지 않는 커널 릴리스에서는) 기본 linux-surface 모듈이 쓰인다.

**상태: linux-surface의 7.3.4 릴리스에 대해 Secure Boot를 끈 Ubuntu 26.04, Debian 13, Arch, Ubuntu 24.04에서 기기에
올렸다. 다른 나열된 릴리스는 기기에서 시험하지 않았다. 아래 검증 범위를 본다.** linux-surface의 실제 커널과 헤더 패키지를 대상으로 컨테이너에서
빌드하고 설치했다. Ubuntu 26.04와 linux-surface의 7.3.4-2-surface를 쓰는 Surface Pro 9에서 모듈 12개가 모두
`updates/dkms`에서 올라왔고, 그 모듈이 다루는 하드웨어는 확인했을 때 동작했다(아래 "확인한 것과 확인하지 않은 것").
`targets.tsv`에 없는 linux-surface 커널 릴리스는 이 모듈을 하나도 받지 못한다. 그때 잃는 것과 커널을 고정하는
방법: [docs/install.md](../docs/install.ko.md#커널-업데이트).
보고: [docs/install.md](../docs/install.ko.md#본-것-보고하기).

NixOS 경로는 이것을 쓰지 않는다. 모든 패치를 넣어 커널 전체를 빌드한다([kernel/](../kernel/README.ko.md)).

## 배포하는 것

| 모듈 | 패치 | 대상 커널에서 복사하는 파일 | linux-surface도 바꾸는 것(오래된 사본이 가릴 수 있음) |
|---|---|---|---|
| `ipu-bridge` | 0001–0005(mainline v7.4에 있음), 0011 | `ipu-bridge.c`; 패치가 바꾸는 동안 `include/media/ipu-bridge.h` | `0013-cameras`(Surface Pro 9 카메라 지원, 전면과 후면 회전 quirk) |
| `ov5693` | 0006(v7.4에 있음), 0020, 0025 | `ov5693.c` | `0013-cameras`(카메라 지원, 0025가 좁히는 게인 범위) |
| `ov13858` | 0022, 0026 | `ov13858.c` | `0013-cameras` |
| `dw9719` | 0021 | `dw9719.c` | `0013-cameras`(Surface Go 2의 probe 수정) |
| `intel_skl_int3472_discrete` | 0015 | `discrete.c`, `discrete_quirks.c`, `clk_and_regulator.c`, `led.c` | `0013-cameras`(`discrete.c`) |
| `ucsi_surface_hid`(새 모듈) | 0008, 0019, [`patches/ucsi-surface-hid-generic.patch`](patches/README.ko.md) | private `ucsi.h`; 기본 드라이버가 있으면 그것도 | 7.3.9-2의 `0007-surface-sam` |
| `surface_charger` | 0009, 0010 | `surface_charger.c` | 7.3.5부터 `0007-surface-sam` |
| `surface_aggregator_registry` | 0012 | `surface_aggregator_registry.c` | `0007-surface-sam`(Surface Laptop 7, Surface Pro 12 항목) |
| `surface_platform_profile` | 0013 | `surface_platform_profile.c` | `0007-surface-sam`(팬 전원 상태; [kernel/README.md](../kernel/README.ko.md)의 고정 시점 뒤에 linux-surface가 더한 `pm_prepare` 반환값 수정) |
| `hid-surface` | 0016, 0017 | `hid-surface.c`(linux-surface에서), private `hid-ids.h` | `0015-hid-surface`(드라이버 자체) |
| `ithc` | 0018, 0033 | `Kbuild`를 포함한 `drivers/hid/ithc/` 전체 | `0006-ithc`(드라이버 자체) |
| `bluetooth`(`sp9-dkms-bluetooth`) | 0023, 0024 | `net/bluetooth/*.c`, `*.h`와 그 `Makefile`, rfcomm, bnep, hidp, 6lowpan 제외 | 없음 |

모듈별 정의는 [`modules/`](modules/)에 있다. 배포하지 않는 것과 그 이유:

- **0007**(UCSI collection을 위한 HID core 그룹): 필요 없다. 대신 `ucsi_surface_hid`가 generic HID 그룹에서
  장치(`0019:045E:005D`)를 맞춘다. `hid-generic`은 다른 드라이버의 표가 맞추는 장치에 bind하지 않으며
  (`hid_generic_match`), hid-generic이 장치에 bind한 뒤에 `ucsi_surface_hid`가 올라오면 HID core가 장치를 다시
  probe하므로(`__hid_bus_driver_added`) 장치가 넘겨진다. 7.3.4 소스를 읽어 안 것이고, 0007 없는 기기에서는 아직
  보지 못했다. 같은 ID의 센서 허브는 `HID_GROUP_SENSOR_HUB`에 있어 맞춰지지 않는다. Arch에서는 HID core가 내장되어
  있으므로(`CONFIG_HID=y`) 0007은 거기서 아예 배포할 수 없다.
- **0014**(i915 PSR2 quirk): DKMS로는 하지 않는다. i915를 다시 빌드해야 한다. 다른 배포판에서는 플랫폼 구성 요소
  `psr`이 커널을 taint하지 않고 debugfs로 PSR1을 강제한다
  ([userspace/platform](../userspace/platform/README.ko.md)).
- **0023, 0024**(Bluetooth): 별도 패키지 `sp9-dkms-bluetooth`에 있다. 아래를 본다.
- **0027–0031**(IR 카메라, IPU6 캡처 경로): 아직 아니다. 새 `vd55g0` 모듈, `ipu-bridge` 안의 0027(드라이버 없이
  배포하면 안 된다. IPU6이 IR 센서를 기다리게 된다), `intel-ipu6-isys` 안의 0030이 필요하다. IR 카메라에는 이
  저장소의 커널이 필요하다. 0030이 없으면 linux-surface 커널에서 packed와 8비트 형식은 여전히 잘려서 온다.
  libcamera는 unpacked 형식을 쓰므로 영향을 받지 않는다.
- **0038**(절전 뒤 HID 센서 복구)은 `struct hid_sensor_common`에서 필드를 하나 뺀다.
  `hid-sensor-trigger`만 교체하면 다른 센서 드라이버는 기존 레이아웃을 그대로 쓴다.
  이 수정을 쓰려면 [전체 커널 패치](../kernel/README.ko.md)를 적용해 빌드한다.

## 소스를 만드는 방법

[`gen.sh`](gen.sh)는 패키지가 `/usr/src/<name>-<version>`에 넣는 트리를 만든다.

1. **대상.** [`targets.tsv`](targets.tsv)는 linux-surface 릴리스 태그(`debian-7.3.4-2`, `arch-7.3.4-2`)를
   모든 입력을 고정해 나열한다: 커널 릴리스 문자열, kernel.org tarball의 sha256, 태그의 linux-surface 커밋,
   Arch는 archlinux/linux 패치의 sha256. 대상마다 생성기는 그 릴리스의 패키지가 빌드된 방식대로 소스를 다시
   만든다(Debian: stable tarball, `pkg/debian/kernel/*.patch`, `patches/<series>/*.patch`를 `git apply`로;
   Arch: tarball, archlinux 패치, PKGBUILD의 패치를 `patch -Np1`로).
2. **패치.** 모듈마다 그 소스에서 파일을 복사하고, 이 저장소의 패치를 그 파일로 한정한 `git apply`로 적용한다
   (fuzz 없음). 대상에 이미 있는 패치는 건너뛴다. 대상 시리즈에서 업스트림으로 선언된 것(`UPSTREAM=0001=7.4`,
   역적용으로 확인), 역적용으로 찾은 것, 또는 대상에 자기 판이 있는 것(`SUPERSEDED=0010=adapter_rating_mw`:
   7.3.5부터의 linux-surface 릴리스는 어댑터 정격을 스스로 `dptf/adapter_rating_mw`로 읽는다)이다.
   적용할 것이 남지 않은 모듈은 그 대상용으로 배포하지 않는다. 적용도 역적용도 되지 않는 패치는 DKMS 전용 rebase들
   (`ALT_PATCHES=NNNN=FILE|FILE`, [`patches/`](patches/README.ko.md))을 정확한 문맥으로 차례로 시도하고,
   그래도 안 되면 생성기가 멈춘다.
3. **검토 관문.** [`lock.tsv`](lock.tsv)는 메인 패키지가 대체하는 모든 파일의 검토한 sha256을 담는다. 대상이 그중
   하나의 다른 판을 내놓으면(stable이나 linux-surface의 변경), 생성기는 멈추고 검토한 판과의 diff를 출력한다.
   읽은 뒤 `dkms/gen.sh lock TAG`로 기록한다. 모듈의 파일을 건드리는 linux-surface 패치 집합이 그 모듈의
   `LS_PATCHES`와 다를 때도 멈춘다(`|`로 나눈 대안은 linux-surface 변경 전후의 릴리스를 다룬다).
   `sp9-dkms-bluetooth`에는 검토 관문이 없다. 그 파일은 대부분의 stable 릴리스에서 바뀌고 언제나 그 릴리스
   자신의 것이다.
4. **변형.** 대상마다 자기 소스 변형(`variants/<hash>/`)을 받는다(결과가 같으면 하나를 공유한다). `dkms.conf`는
   `BUILD_EXCLUSIVE_KERNEL`을 `kernels`에 있는 커널 릴리스와 정확히 같게 두며, 모두 한 시리즈에 속한다. 그
   `PRE_BUILD` 단계 [`select-variant`](select-variant)가 `modules` 목록과 `Kbuild`를 포함한 해당 커널의 변형을
   복사한다. `dkms.conf`의 모듈 배열도 DKMS의 `kernelver`에 따라 같은 목록을 고른다. 같은 패키지 안에서도
   대상별로 필요한 모듈은 다를 수 있다. 7.3.9 리비전 2–3은 충전기 수정 둘이 업스트림에 있어 커널의
   `surface_charger`를 쓰고, 이전 대상만 그 모듈을 빌드한다. 같은 기본 모듈을 강제 설치하지 않는다. 그래서 한 릴리스용으로
   빌드한 모듈이 다른 릴리스의 사본인 일은 없고, 이 패키지가 대체하는 파일의 stable 수정이 가려지는 일도 없다. 그 밖의
   커널 릴리스에서는 dkms가 빌드를 건너뛰고(exit 77, "BUILD_EXCLUSIVE directive which does not match";
   `dkms autoinstall`은 0으로 끝나므로 커널 갱신이 실패하지 않는다) 패키지가 갱신될 때까지 기본 모듈이 쓰인다.
5. **DKMS 전용 조정**([`patches/`](patches/README.ko.md)): `ipu-bridge-genksyms.patch`는 기본 `ipu-bridge.h`의
   MODVERSIONS CRC를 유지한다(Debian 커널은 `CONFIG_MODVERSIONS=y`다. 가져다 쓰는 intel-ipu6, intel-ipu7,
   ipu3-cio2, ivsc-csi, intel_cvs는 ipu-bridge 자신의 `ipu_bridge_parse_ssdb`를 넘기고, atomisp의 자체 콜백은 위치가
   바뀌지 않는 필드에만 쓴다). `ucsi-surface-hid-generic.patch`는 위와 같다. 심볼을 export하는 모듈(`ipu-bridge`,
   `bluetooth`)에는 생성기가 `genksyms-compat/linux/compiler-gcc.h`도 더한다. 이것은 genksyms가
   `CC_HAS_TYPEOF_UNQUAL`을 커널의 컴파일러(`CONFIG_GCC_VERSION`)로 정하게 한다. gcc 14부터 per-CPU 포인터 타입이
   `__seg_gs`를 달고 있어서, Debian 13(gcc 14)이나 Ubuntu 26.04(gcc 15)가 linux-surface의 gcc 11 커널을 대상으로
   빌드했을 때 `ipu-bridge` export 3개 중 2개, `bluetooth` export 93개 중 83개의 CRC가 바뀌었다. 컴파일된 코드는
   영향을 받지 않는다.

트리 안의 `SOURCES`는 변형과 모듈마다 각 파일의 base sha256, 적용한 패치와 건너뛴 패치, 같은 파일에 대한
linux-surface 패치를 기록한다.

```sh
dkms/gen.sh targets debian                                     # tags of one kind
dkms/gen.sh tree --out out/sp9 $(dkms/gen.sh targets debian)   # main package tree
dkms/gen.sh tree --out out/sp9-bt --package bluetooth $(dkms/gen.sh targets debian)
dkms/check-build.sh out/sp9 /usr/src/linux-headers-7.3.4-2-surface   # out-of-tree build and checks
```

캐시(`~/.cache/sp9-dkms`, 준비한 대상 하나에 약 1.8 GB)는 tarball과 준비한 소스를 담는다. 패키지 버전은 이
저장소의 모든 패키지가 받는 프로젝트 버전이다([docs/releasing.md](../docs/releasing.ko.md)): 태그 `v0.2.0`에서
`0.2.0`, 그 뒤에는 `0.2.0+git5.gabc1234`, 그 전에는 `0.2.0~git49.gabc1234`(Arch pkgver로는 `0.2.0.r5.gabc1234`,
`0.2.0pre.r49.gabc1234`).

## Bluetooth: `sp9-dkms-bluetooth`

0023(대역 외 데이터를 쓰는 LE legacy 페어링: Type Cover 펜 슬롯에서 Slim Pen 2의 결합)과 0024(다시 본딩한 장치의
재연결)는 `net/bluetooth`에 있으므로 `bluetooth.ko` 전체를 다시 빌드한다. 이 모듈은 크고, 보안과 관련 있고,
대부분의 stable 릴리스에서 바뀌므로, 실행 중인 커널 릴리스와 정확히 같은 `net/bluetooth`에서만 빌드한다. 패키지는
대상마다 그것을 담는다. 그 밖의 릴리스에서는 빌드하지 않고 기본 `bluetooth.ko`가 남는다(`sp9-dkms-status`가 그렇게
알린다). 그래서 커널 갱신 뒤 패키지가 갱신될 때까지 펜의 커버 결합이 없다. 설치되어 있는 동안에는 모든 Bluetooth
장치가 다시 빌드한 모듈을 쓴다. MODVERSIONS로 export한 심볼 93개 모두의 CRC를 커널의 `Module.symvers`와 비교했고
일치하므로, btusb, btintel, rfcomm, bnep, hidp가 이 모듈 위에 올라간다. 펜의 커버 결합이 필요 없으면 이 패키지는
건너뛴다.

## 설치

linux-surface 커널과 그 헤더 패키지를 쓰는 시스템에서, 이 저장소의 패키지 저장소로부터
([docs/install.md](../docs/install.ko.md) 참고) 설치한다.

```sh
sudo apt install sp9-dkms                 # Debian, Ubuntu; add sp9-dkms-bluetooth for the pen coupling
sudo pacman -S sp9-dkms                   # Arch; the same for sp9-dkms-bluetooth
sp9-dkms-status                           # per installed kernel: covered or not, built or not, which file loads
sudo reboot
```

Ubuntu에서 dkms는 배포판 커널의 헤더(`linux-headers-generic | … | linux-headers`)를 추천하는데,
`linux-headers-surface`는 이것을 제공하지 않으므로, 추천 패키지를 켠 채로는 apt가 여기서 아무것도 쓰지 않는 헤더를
설치한다(Ubuntu 26.04에서 `linux-headers-7.0.0-1002-gke`). dkms를 먼저 `--no-install-recommends`로 설치하거나,
나중에 그 헤더를 제거한다([docs/install-debian-ubuntu.md](../docs/install-debian-ubuntu.ko.md) 1절). Debian 13에서는
그러지 않는다. 그곳의 dkms는 헤더가 아니라 컴파일러를 추천하므로 `--no-install-recommends`로는 `gcc`가 없어 빌드가
실패한다. 거기서는 dkms를 추천 패키지와 함께 설치한다.

패키지는 헤더가 있는 설치된 모든 커널에 대해 dkms를 실행하고(Debian: dkms 메인테이너 스크립트, Arch: dkms의
pacman hook), 나중에 커널이나 헤더 패키지가 설치될 때 다시 실행한다. 모듈은 다음 부팅부터(또는 기본 모듈을 내린
뒤부터) 쓰인다. `surface_aggregator_registry`는 linux-surface 위키가 initramfs에 넣으라고 권하는 모듈 중 하나다.
그렇게 했다면 설치 뒤 initramfs를 다시 만든다(`sudo update-initramfs -u`, Ubuntu 26.04처럼 dracut이 만드는 곳에서는
`sudo dracut --regenerate-all -f`, `sudo mkinitcpio -P`). 그러지 않으면 initramfs의 기본 사본이 먼저 올라와 0012의
RTC 노드가 없다.

제거: `sudo apt remove sp9-dkms sp9-dkms-bluetooth` 또는 `sudo pacman -R sp9-dkms sp9-dkms-bluetooth`.
dkms가 모듈을 지우고 기본 모듈이 다시 쓰인다.

## Secure Boot

### Debian과 Ubuntu

linux-surface의 Debian 커널은 `CONFIG_IMA_ARCH_POLICY=y`이고, 이 설정은 Secure Boot가 켜져 있을 때 모듈 서명을
필수로 만든다. 그래서 서명되지 않은 DKMS 모듈은 거기서 올라가지 않는다. dkms는 자기가 빌드한 것을 서명한다.

- **Ubuntu**(24.04의 dkms 3.0.11과 26.04의 3.2.2, 컨테이너에서 봄): `shim-signed`가 설치되어 있으면 dkms는
  `/var/lib/shim-signed/mok/MOK.priv`와 `MOK.der`를 쓰고, 처음 쓸 때 만들며, 모든 모듈을 서명한다
  (`Sign command: /usr/bin/kmodsign`). `update-secureboot-policy`가 없으면 "modules won't be signed"를 출력한다.
- **Debian**(Debian 13의 dkms 3.2.2, 컨테이너에서 봄): dkms가 `/var/lib/dkms/mok.key`와 `mok.pub`를 만들고 그것으로
  서명한다.

인증서는 shim의 MokManager로 한 번 등록해야 한다.

```sh
sudo mokutil --import /var/lib/shim-signed/mok/MOK.der     # Ubuntu; Debian: /var/lib/dkms/mok.pub
# choose a one-time password; it is needed once, at the next boot
sudo reboot
# blue MokManager screen: Enroll MOK -> Continue -> Yes -> the password -> Reboot
mokutil --test-key /var/lib/shim-signed/mok/MOK.der        # "is already enrolled"
```

Ubuntu에서는 Secure Boot가 켜진 채 DKMS 패키지를 설치하면 debconf로 그 비밀번호를 묻고 키를 대신 가져오기도 한다.
그 밖에 일어나는 일(shim의 `MokManager.c`를 읽어 안 것):

- MokManager는 요청을 읽고 **곧바로 펌웨어 변수에서 지운다**. 그래서 요청은 부팅 한 번에만 유효하다. 10초
  카운트다운을 그냥 보내거나 "Continue boot"를 고르면 요청이 사라진다.
- 틀린 비밀번호는 다시 입력할 수 있다. **세 번** 틀리면 MokManager가 "Failed to enroll keys"를 보이고 아무것도
  등록되지 않는다. 두 경우 모두 `mokutil --import`를 다시 실행하고 재부팅한다.
- 키가 등록되기 전에는 Secure Boot에서 DKMS 모듈이 올라가지 않고("Key was rejected by service") 같은 이름의 기본
  모듈도 대신 올라가지 **않는다**. 그 모듈이 다루는 장치(카메라, Type Cover 키, 터치)는 키를 등록하거나 패키지를
  제거할 때까지 동작하지 않는다. 모듈이 설치된 커널로 재부팅하기 전에 등록한다.

linux-surface 커널 자체는 linux-surface의 자체 키로 서명되어 있고, 그 키는 위키 안내대로 이미 등록했을 것이다.
DKMS 키는 두 번째 로컬 MOK다. 그 개인 키는 기기에 둔다. 그것을 읽을 수 있는 사람은 누구나 커널이 받아들이는 모듈을
서명할 수 있다.

### Arch

linux-surface의 Arch 커널은 `CONFIG_IMA_ARCH_POLICY`도 `CONFIG_MODULE_SIG_FORCE`도 설정하지 않으므로 서명되지 않은
모듈을 올린다(커널이 `E`로 taint된다). 서명은 선택이다. MOK나 db에(shim이나 sbctl로) 등록한 자기 키로 서명하려면
dkms가 그 키를 가리키게 한다.

```sh
# /etc/dkms/framework.conf.d/sp9.conf
mok_signing_key=/etc/dkms/keys/MOK.key
mok_certificate=/etc/dkms/keys/MOK.der      # DER certificate of the same key
```

그리고 다시 빌드한다(`sudo dkms autoinstall -k <release>` 또는 패키지 재설치). 그 파일이 없으면 Arch의 dkms
(3.4.5, 컨테이너에서 봄)는 자기 `/var/lib/dkms/mok.key`를 만들어 그것으로 서명한다. 해가 없고, 그 인증서를 등록한
뒤에야 의미가 있다.

## CI

[`.github/workflows/dkms.yml`](../.github/workflows/dkms.yml)은 `debian`과 `arch`에 대해
[`ci/run.sh`](ci/run.sh)를 두 모드로 실행한다.

- **고정 대상 검증**(push, pull request, 태그 릴리스): `targets.tsv`의 검토된 입력만 생성하고 시험한다.
  Packages 워크플로가 이 모드를 명시적으로 선택하고, 통과해야 게시한다. 새 업스트림 릴리스가 태그 빌드의 입력을
  바꾸지 않는다. 태그 push는 별도의 중복 DKMS 실행을 시작하지 않는다.
- **업스트림 추적**(매일, 또는 수동 실행에서 `discover-new`를 켰을 때):
  [`ci/new-targets.sh`](ci/new-targets.sh)도 실행한다. linux-surface의 GitHub 릴리스를 읽고 모든 입력이 고정된
  후보 줄을 출력한다. 후보는 각각 따로 생성한다. 검토에서 막힌 후보의 컨테이너 시험만 건너뛰고, 고정 대상과 다른
  후보의 시험은 계속한다. 탐색·생성·빌드·설치 중 하나라도 실패하면 추적 작업은 여전히 실패한다.

두 모드 모두 나열된 대상으로 패키지를 빌드한다(Debian은 `ubuntu:24.04`, Arch는 `archlinux`에서).
생성한 대상마다 linux-surface의 실제 헤더와 커널 패키지를 받고, 새 `ubuntu:24.04`, `ubuntu:26.04`, `debian:13`,
`archlinux` 컨테이너에서 [`ci/container-test.sh`](ci/container-test.sh)를 실행한다: out-of-tree 빌드
([`check-build.sh`](check-build.sh): modpost 오류 없음, vermagic이 기본 모듈과 같음, export한 CRC가 커널의
`Module.symvers`와 같음), 설치, `modinfo`와 `modprobe --dry-run`이 `updates/dkms`를 가리키는지, dkms 서명,
같은 시리즈의 알 수 없는 릴리스를 건너뛰는지. 후보는 배포 패키지가 아니라 각자 생성한 트리로 시험한다.

어느 모드도 `targets.tsv`를 고치거나 검토 관문을 우회하지 않는다. 새 릴리스는 바뀐 파일을 전부 검토하고, 후보 줄을
더하고, 요청이 있으면 `dkms/gen.sh lock TAG`를 실행하고, 시험한 뒤 커밋한다. 작업 요약과 로그 artifact는 고정 대상만
검증한 경우, 탐색 실패, 새 릴리스가 없는 경우를 구별한다. `pkg-deb-all-sp9-dkms`와 `pkg-arch-sp9-dkms` artifact에는
고정 대상의 패키지만 담긴다. Packages 워크플로가 다른 패키지와 같은 apt와 pacman 저장소에 게시한다.

로컬의 `ci/run.sh KIND OUTDIR`는 고정 대상 검증이 기본이다. 추적하려면 `NO_NEW=0`을 명시한다.
[`ci/test-run.sh`](ci/test-run.sh)는 모드 선택, 후보별 격리, 실패 전파를 시험한다.
[`ci/test-gen.sh`](ci/test-gen.sh)는 정확한 문맥의 rebase, 커널별 모듈 목록, 미지원 커널과 검토하지 않은 소스의
거부를 시험한다. 둘 다 CI의 실제 검사에 앞서 오프라인으로 실행한다.

새 커널 시리즈(7.4)는 패치가 적용되는 한 더 필요한 것이 없다. 거기서 0001–0006은 건너뛰고(업스트림), `ipu-bridge`는
0011만 담고 함께 넣는 헤더 없이 배포된다.

## 확인한 것과 확인하지 않은 것

개발 머신(NixOS, 거기에는 아무것도 올리거나 설치하지 않음)에서 linux-surface의 `debian-7.3.4-2`와 `arch-7.3.4-2`
패키지로, rootless 컨테이너에서 확인했다: [kernel/PROVENANCE.md](../kernel/PROVENANCE.ko.md#dkms)의 표를 본다.
`targets.tsv`의 이후 릴리스(7.3.5와 7.3.6)는 CI에서만 만들고 컨테이너에서 시험했다. 이 릴리스들은 어댑터 정격을
스스로 읽고(`dptf/adapter_rating_mw`, `has_dptf` 속성이 있는 기기에서) Surface Pro 9에 자기 registry 그룹을 준다.
거기서 패키지는 패치 0010을 배포하지 않고, 도우미는 `input_power_limit` 대신 그 파일을 읽는다.

7.3.9 대상 여섯 개(Debian과 Arch, 리비전 1–3)는 소스를 검토하고 로컬에서 생성했다.
Debian 패키지는 Ubuntu 24.04·26.04와 Debian 13에서, Arch 패키지는 Arch에서 CI 컨테이너 빌드·설치
검사를 통과했다. 기기에서는 시험하지 않았다. 리비전 1의 주 패키지 파일은 7.3.6과 같다.
리비전 2–3에서는 OV13858 lane·link 설정과 회전 quirk, 다른 모델의 registry 노드와 SP9 그룹 이름,
OV7251 GPIO 매핑, 충전기 probe와 sysfs 처리가 바뀐다. 리비전 2에는 원래 UCSI 드라이버도 변경 없이 들어 있고,
리비전 3에서는 다시 빠진다. rebase는 이 변경을 보존하고, 드라이버가 있으면 다시 더하지 않는다.
후기 안정 커널의 Bluetooth RCU 키 복사와 잠긴 resolving-list 조회도 보존한다. 리비전 2–3은 기본 충전기
모듈을 쓰고, 그 패치가 아직 필요한 대상만 대체 모듈을 빌드한다.

Ubuntu 26.04, linux-surface의 `7.3.4-2-surface`, Secure Boot 끔인 Surface Pro 9에서 확인했다(한 회차,
[docs/test-results.md](../docs/test-results.ko.md#ubuntu-2604-패키지-경로)): `sp9-dkms`와 `sp9-dkms-bluetooth`가
실행 중인 커널에 대해 빌드되고 설치된다. 모듈 12개가 모두 `updates/dkms`에서 올라온다(`sp9-dkms-status`, 올라온 각
모듈의 파일). `ucsi_surface_hid`가 bind한다(`typec` 포트 두 개). DKMS `surface_aggregator_registry`가 dracut
initramfs에 들어 있다. 카메라, Type Cover, 터치, 펜과 펜의 커버 결합이 동작한다(관찰). 커널은 O와 E로 taint된다
(12288): out-of-tree 모듈, 등록된 키로 서명되지 않음. MOK를 등록하지 않았으므로 예상대로다.

Ubuntu 24.04, Debian 13, Arch(linux-surface의 `7.3.4.arch1-2`)는 Secure Boot를 끄고 기기에서 각각 한 회차씩 했다.
모듈 12개가 모두 `updates/dkms`에서 올라오고, taint는 12288이다
([Ubuntu 24.04](../docs/test-results.ko.md#ubuntu-2404-패키지-경로),
[Debian 13](../docs/test-results.ko.md#debian-13-패키지-경로),
[Arch](../docs/test-results.ko.md#arch-linux-패키지-경로)). Arch에서 mkinitcpio 이미지에는 그 모듈이 하나도 없다.

확인하지 않은 것: 기기에서의 Ubuntu 26.10과 Debian testing, Secure Boot에서의 MOK 등록과 서명된 모듈 로드,
한 커널 릴리스에서 다음 릴리스로의 업그레이드 경로.
