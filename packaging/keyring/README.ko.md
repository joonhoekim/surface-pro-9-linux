<!-- source-blob: ddf4b5f5c957 -->
# packaging/keyring

여기 있는 `sp9-archive-keyring.asc`는 이 프로젝트의 apt와 pacman 저장소를 서명하는 OpenPGP 공개 키다.
keyring 패키지(`sp9-archive-keyring`, `sp9-keyring`)가 이것을 설치하고, CI는 서명 비밀 키가 이 키에 속하는지
확인한다. 이 키는 [tools/repo-key.sh](../../tools/repo-key.sh)로 오프라인에서 한 번 만든다. 지문은
[SECURITY.md](../../SECURITY.ko.md)에 있다.
