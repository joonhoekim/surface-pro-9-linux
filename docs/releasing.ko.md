<!-- source-blob: ce9ed8779b44 -->
# 릴리스

저장소에는 버전이 하나 있고(`X.Y.Z`, [Semantic Versioning](https://semver.org/spec/v2.0.0.html)), 릴리스는 `main` 위의 태그 `vX.Y.Z`다. 1.0.0 전에는 마이너 버전이 동작이나 옵션을 바꿀 수 있다.

## 버전이 있는 곳

| 대상 | 버전을 가져오는 곳 |
|---|---|
| [`helper/Cargo.toml`](../helper/Cargo.toml)의 `[workspace.package] version` | 버전을 적는 유일한 곳 |
| 도우미 크레이트(`sp9-helperd`, `sp9-ctl`, `sp9-settings`, `sp9-digitizer`, `sp9-digitizerd`) | `version.workspace = true` |
| `sp9-ctl`, `sp9-helperd`, `sp9-digitizerd`, `sp9-settings`의 `--version`과 `Version` D-Bus 속성 | [`helper/version-build.rs`](../helper/version-build.rs): 크레이트 버전에, 빌드가 정확히 태그 `v<version>`에 있지 않으면 괄호 안에 `git describe`를 붙인다(`0.1.0 (v0.1.0-4-g1a2b3c4-dirty)`; 첫 태그 전에는 커밋만). 저장소가 없으면(tarball, Nix 샌드박스) 버전만, 또는 환경의 `SP9_GIT_DESCRIBE` |
| Nix 패키지 `sp9-helper`, `sp9-digitizerd`, `surface-pen-tools` | `helper/Cargo.toml`을 읽는 [`nix/version.nix`](../nix/version.nix). 패키지는 접미사용 선택 인자 `gitDescribe`를 받는다 |
| `kernel`, `libcamera` 패키지 | 각자의 업스트림 버전(7.3.4, 0.8.0). 그 위의 패치는 릴리스의 일부다 |

## 릴리스 만들기

1. 깨끗한 작업 트리의 최신 `main`에서 [CONTRIBUTING.md](../CONTRIBUTING.ko.md)의 점검을 실행한다:
   `nix run nixpkgs#reuse -- lint`, `tools/public-scan.sh`, `helper/`에서 `cargo test`, 그리고
   `nix flake check`(CI도 같은 것을 실행한다).
2. `helper/Cargo.toml`에 버전을 적고 lock 파일을 갱신한다: `helper/`에서 `cargo update --workspace`
   (워크스페이스 자신의 항목만 바뀐다).
3. [CHANGELOG.md](../CHANGELOG.ko.md)에서 `[Unreleased]`를 `[X.Y.Z] - YYYY-MM-DD`로 바꾸고, 그 위에 비어 있는 새
   `[Unreleased]`를 시작하고, 맨 아래의 비교 링크를 갱신한다.
4. [README.md](../README.ko.md)의 수치(패치, 시험 집계)가 바뀌었으면 트리에 맞춘다.
5. 커밋하고(`Release X.Y.Z`), annotated 태그를 달고, 둘 다 푸시한다:

   ```sh
   git tag -a vX.Y.Z -m "X.Y.Z"
   git push origin main vX.Y.Z
   ```

6. 태그에서 빌드한 것이 버전만 보고하는지 확인한다: `cargo run -p sp9-ctl -- --version`이
   `sp9-ctl X.Y.Z`를 출력한다.
7. 태그에서 GitHub 릴리스를 만들고 CHANGELOG 절을 본문으로 쓴다.

릴리스에 대한 수정은 먼저 `main`에 들어가고 `X.Y.Z+1`로 릴리스한다. 릴리스 브랜치는 없다.

## 패키지와 저장소

태그는 패키지도 게시한다([packaging/README.md](../packaging/README.ko.md)). Packages 워크플로
([`.github/workflows/packages.yml`](../.github/workflows/packages.yml))는 푸시된 태그 `vX.Y.Z`에서 실행된다:

1. `v`에 `helper/Cargo.toml`의 버전을 붙인 것이 아닌 태그는 거부한다. (태그를 달기 전에 `helper/data/`의 AppStream metainfo에도 버전과 날짜를 추가한다,
   `<releases><release version="X.Y.Z" date="YYYY-MM-DD"/>`(최신이 먼저). 날짜가 없는 릴리스는 AppStream 검증에 실패하고, 그에 따라 lintian과 설치 시험도 실패한다.)
2. 소스 tarball(트리와 vendored Rust 크레이트), [`packaging/targets.tsv`](../packaging/targets.tsv)의 모든 릴리스에 대한 Debian·Ubuntu 패키지,
   Arch 패키지와 `sp9-libcamera`를 빌드하고, lintian, namcap, 설치 시험을 실행하며, 첫 실패에서 멈춘다: 그때는 아무것도 게시되지 않는다.
   DKMS 작업은 `dkms/targets.tsv`의 검토된 커널을 검증한다(`discover-new: false`). 새 업스트림 커널은
   릴리스 빌드 중 탐색하지 않고, 별도의 일일·수동 DKMS 실행에서 추적한다. 고정 대상의 DKMS 실패는 여전히 게시를 막는다.
3. 비밀 값 `SP9_REPO_SIGNING_KEY`의 서브키로 apt·pacman 저장소에 서명하고 GitHub 릴리스를 만든다. 본문은 CHANGELOG 절이며(위의 7단계), 패키지, 소스 tarball,
   채워진 PKGBUILD, `SHA256SUMS`와 그 서명, `pages-packages.tar.gz`를 붙인다. 릴리스가 이미 있으면 파일을 거기에 추가한다.
4. 성공하면 Website 워크플로가 시작되어 `/packages/` 아래에 저장소를 둔 사이트를 배포한다.

배포가 끝나면 `apt update`와 `pacman -Sy`로 새 버전이 보이는지 확인한다. 시험 기기에서는
[Debian과 Ubuntu](install-debian-ubuntu.ko.md#6-확인) 또는 [Arch](install-arch.ko.md#6-확인)의 확인 절차를 따른다.
Debian이나 Ubuntu 컨테이너에서는 `apt-cache policy sp9-helper`를 쓴다.

실패한 실행은 `main`에서 고치고 다음 패치 버전으로 다시 태그를 단다. 게시된 태그는 옮기지 않는다. 트리 밖의 이유로 실패한 실행은 다시 돌릴 수 있다(Actions, "Re-run jobs").

### 한 번만: 서명 키

첫 릴리스 전에:

1. 신뢰할 수 있는 기계에서 `DIR`을 저장소 밖에 두고 `tools/repo-key.sh DIR`. certify 전용 Ed25519 기본 키와 Ed25519 서명 서브키(2년)를 만들고, 기본 키의 암호를 묻고,
   공개 키, CI용 서브키, 둘의 백업을 쓴다.
2. `DIR/sp9-archive-keyring.asc`를 `packaging/keyring/`에 복사하고 지문을
   [SECURITY.md](../SECURITY.ko.md#패키지-서명)에 적는다. 둘 다 커밋한다.
3. `gh secret set SP9_REPO_SIGNING_KEY < DIR/signing-subkey-secret.asc`를 실행하고 그 파일을 지운다.
4. `DIR`(기본 키)은 오프라인으로 보관한다.
5. GitHub Pages를 켜고 소스를 "GitHub Actions"로 한다(Settings, Pages). 웹사이트에 이미 필요한 설정이다.

### 서브키 갱신 또는 교체

서브키는 2년 뒤 만료된다. 몇 달 전에 갱신해서, 새 서브키를 담은 keyring 패키지가 옛 서브키가 아직 통할 때 사용자에게 닿게 한다:

1. `tools/repo-key.sh --renew-subkey DIR`이 새 서명 서브키를 추가한다(기본 키의 암호를 묻는다).
2. 새 `sp9-archive-keyring.asc`를 `packaging/keyring/`에 복사하고, 커밋하고, 릴리스한다: 이제 keyring 패키지가
   두 서브키를 모두 담는다.
3. `gh secret set SP9_REPO_SIGNING_KEY < DIR/signing-subkey-secret.asc`. 다음 릴리스는 새 서브키로
   서명된다.

비밀 값이 유출되면: 기본 키로 서브키를 폐기하고(`gpg --homedir DIR/gnupg --edit-key FINGERPRINT`,
`key N`, `revkey`), 위처럼 갱신하고, 즉시 릴리스하고, 보안 권고에서 알린다. 기본 키를 잃거나 유출되면
첫 키와 같은 방식으로 새 키를 배포해야 하고([install-debian-ubuntu.md](install-debian-ubuntu.ko.md)와 [install-arch.md](install-arch.ko.md)의 2절), 사용자는 그것을 다시 신뢰해야 한다.
