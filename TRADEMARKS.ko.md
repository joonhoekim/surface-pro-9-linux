<!-- source-blob: d87e72dc6f53 -->
# 이름과 상표 정책

라이선스([LICENSE](LICENSE)와 [NOTICE](NOTICE) 참고)는 코드와 문서에 적용된다. 프로젝트의 이름, 아이콘, 이 저장소를
가리키는 식별자에는 적용되지 않는다. 이 문서는 그것들을 어떻게 써도 되는지 정한다. 목적은 사용자가 다른 사람의 빌드를
이 프로젝트의 것으로 착각하지 않게 하는 것이며, 라이선스가 코드에 허용하는 일을 제한하지 않는다.

아래에서 "프로젝트 이름"은 `surface-pro-9-linux`와 여기서 공개한 구성 요소의 이름
(`sp9-helperd`, `sp9-ctl`, `sp9-settings`, `sp9-digitizerd`)을 뜻한다. "아이콘"은 웹사이트의 아이콘과
설정 앱의 아이콘을 뜻한다.

## 해도 되는 것

1. **이 저장소의 코드를 고치지 않고 프로젝트 이름으로 재배포한다.** 무료든 유료든 괜찮다. 다만 출처를 밝히고
   자신이 이 프로젝트인 것처럼 내세우지 않는다.
2. **자신의 작업이 이 프로젝트에 기반한다고 말한다.** "based on surface-pro-9-linux", "uses the surface-pro-9-linux
   kernel patches" 같은 사실 진술은 괜찮다.
3. **프로젝트에 링크하고 프로젝트에 관해 글을 쓴다.** 리뷰와 튜토리얼도 포함한다.

## 다른 이름이 필요한 것

4. **고친 빌드, 기본값이 다른 빌드, 포크는 자기 이름과 아이콘을 쓴다.** 그것을 "surface-pro-9-linux", "official",
   또는 이 프로젝트로 읽힐 만한 이름으로 부르지 않는다.
5. **포크는 이 프로젝트를 가리키는 식별자를 바꾼다.** 모두 [`helper/data/`](helper/data/) 아래에 정의되어 있고
   도우미의 코드, `helper/install.sh`, NixOS 모듈에서 참조한다:
   - D-Bus 이름 `io.github.joonhoekim.OpenDeviceHelper1`과 `io.github.joonhoekim.Sp9Digitizer1`, 그리고 그
     버스 정책 파일과 서비스 파일;
   - polkit 동작 접두사 `io.github.joonhoekim.opendevicehelper.sp9`와 정책 파일의 `<vendor>`;
   - 애플리케이션 ID `io.github.joonhoekim.OpenDeviceHelper.SurfacePro9`(desktop 파일, 아이콘, AppStream
     metainfo)와 metainfo의 홈페이지 URL.

   같은 이름을 쓰는 두 설치본은 서로의 서비스와 정책을 덮어쓰고, 사용자는 어느 쪽이 비밀번호를 물었는지
   알 수 없다.

## 다른 회사의 이름

6. 이 프로젝트는 **Microsoft, Intel, Realtek, linux-surface 프로젝트와 제휴하지 않았고, 그들의 보증이나 후원을 받지
   않는다.** "Microsoft", "Surface", "Surface Pro", "Slim Pen", "Type Cover", "Windows"는 Microsoft 그룹 회사들의
   상표다. "Intel"과 "Iris"는 Intel Corporation 또는 그 자회사의 상표다. "Realtek"은 Realtek Semiconductor Corp.의
   상표다. 이 프로젝트는 이 이름들을 기기와 함께 동작하는 소프트웨어를 가리키는 데만 쓰며, 이 프로젝트의 작업을
   쓰는 사람도 그래야 한다. 그들의 로고나 제품 이미지를 함께 쓰지 않는다. 이 프로젝트의 아이콘은 직접 그린 것이다.

어떤 사용이 괜찮은지 확실하지 않으면 이슈를 열어 묻는다.
