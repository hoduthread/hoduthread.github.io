# 호두의 뜨개 스레드

[호두의 뜨개 스레드](https://hoduthread.github.io/)는 Astro 7과 Tailwind CSS 4로 만드는 한국어 뜨개 기록장입니다. 작품·일기·실 후기는 저장소에서 관리하고, 방문 수·조회 수·응원·댓글은 Firebase Firestore에 저장합니다.

## 시작하기

Node 버전은 `.nvmrc`에 맞춥니다. Windows에서 nvm-windows를 사용하는 경우 `nvm use 24.24.0`은 다른 프로젝트에도 영향을 줄 수 있습니다. 현재 PowerShell에서만 바꾸려면 설치 후 다음처럼 실행합니다.

```powershell
$env:Path = "$env:NVM_HOME\v24.24.0;$env:Path"
node --version
npm ci
npm run dev
```

[로컬 사이트](http://localhost:4321/)에서 확인합니다. 로컬 개발 서버와 빌드 미리보기에서는 운영 Firestore에 연결하지 않습니다. 기존 저장소를 그대로 사용하면 되며 Git 초기화나 원격 주소 재설정은 필요하지 않습니다.

## 기록 작성

| 기록 | 수정할 위치 | 작성 요령 |
| --- | --- | --- |
| 작품 로그 | `src/content/projects/YYYY-MM-slug/index.md` | `templates/project-template.md`를 복사하고 사진도 같은 폴더에 둡니다. |
| 뜨개 일기 | `src/content/diary/YYYY-MM-DD-slug.md` | `templates/diary-template.md`를 사용합니다. 사진이 있으면 같은 이름의 폴더 아래에 `index.md`로 저장해도 됩니다. |
| 실 후기 | `src/content/yarns/slug.md` | `templates/yarn-template.md`를 참고합니다. 재구매 미정이면 `repurchase`를 생략합니다. |
| 바늘·도구·도안 | `src/data/tools.json`, `src/data/patterns.json` | 도안의 `projectRef`와 작품의 `yarnRef`는 대상의 슬러그와 맞춥니다. |
| 소개와 시작일 | `src/data/site.ts` | 홈과 소개의 D+는 시작일을 첫날로 계산하고 한국 날짜가 바뀌면 갱신됩니다. |

작업한 날에는 `workLog` 끝에 항목을 추가하고 작품의 `progress`와 `currentStep`도 갱신합니다. 날짜는 따옴표로 감싼 `"12.13"` 또는 `"2026-12-13"` 형식으로 입력합니다. 해가 바뀌는 장기 작업에는 연도를 포함하세요.

뜨기 진도가 100%인 날과 세탁·시착을 끝낸 날은 다를 수 있습니다. 최종 완성 시 `status: completed`와 `finishedAt`을 함께 기록합니다. 캘린더는 해당 날짜에만 완성 표시를 붙입니다. 같은 날 작업이 여러 건이면 마지막 항목에 표시하고, 그날 기록이 없으면 완성 항목을 추가합니다. 완성일이 누락된 기존 완성작은 첫 100% 기록을 사용합니다.

**기존 글의 슬러그를 유지하세요.** 작품과 일기의 경로는 링크와 Firestore 식별자(`projects__슬러그`, `diary__슬러그`)에 쓰입니다. 새 슬러그는 영문·숫자·한글·하이픈·밑줄로 작성하며 접두사 포함 150자 이내로 둡니다.

## 검증과 배포

```sh
npm test
npm run build
npm run test:browser
npm audit
```

- `npm test`는 한국 날짜와 완성일 처리 로직을 확인합니다.
- `npm run build`는 타입 검사 후 정적 파일을 `dist/`에 생성합니다. `npm run preview`로 확인합니다.
- `npm run test:browser`는 설치된 Chrome을 사용해 빌드 결과를 검사합니다. 로컬 4327번 포트를 사용하며 외부 요청을 차단합니다.
- `.github/workflows/deploy.yml`은 main 푸시 또는 수동 실행 시 설치, 테스트, 빌드, 브라우저 검증을 거쳐 GitHub Pages에 배포합니다.
- `package.json`의 overrides는 typography와 SVGO의 하위 의존성 보안 업데이트를 위한 설정입니다. 상위 패키지 업데이트 시 호환성과 제거 가능 여부를 다시 확인합니다.

## Firebase 운영

운영 대상은 `hoduthread` 프로젝트입니다. 빌드된 사이트를 `https://hoduthread.github.io`에서 열 때만 동작합니다. 도메인을 바꾸면 `astro.config.mjs`와 `src/lib/firebase.ts`의 허용 주소를 함께 확인하세요. 브라우저의 주소 검사는 개발 중 오집계를 막습니다. 실제 데이터 접근은 [Firestore 규칙](https://firebase.google.com/docs/firestore/security/rules-conditions)이 제어합니다.

### 로컬 규칙 테스트

Firebase CLI와 Java 21 이상을 준비하고 다음 명령을 실행합니다. Windows에서 에뮬레이터에 한국어 오류 메시지가 누락된 경우 현재 터미널의 `JAVA_TOOL_OPTIONS`에 `-Duser.language=en -Duser.country=US`를 지정합니다.

```sh
firebase emulators:exec --only firestore --project demo-knitting-log "npm run test:rules"
```

테스트는 127.0.0.1의 8180번 포트에서 전용 데모 프로젝트 데이터를 초기화합니다. 집계 증가량, 댓글 필드와 길이, 조회 한도, 수정·삭제 차단을 확인합니다.

### 운영 반영 순서

Pages 배포와 Firebase 설정은 별개입니다. 관리자 권한으로 기존 규칙과 인덱스를 먼저 비교해 다른 설정이 유실되지 않게 합니다.

1. [복합 인덱스](https://firebase.google.com/docs/firestore/query-data/indexing)를 `firestore.indexes.json`과 대조합니다. `firebase deploy --only firestore:indexes --project hoduthread`로 반영하고 준비 상태를 확인합니다. 인덱스가 준비되기 전에는 문서 ID 순으로 페이지를 읽으므로 가장 최근 댓글이 첫 화면에 없을 수 있습니다.
2. 사이트를 배포합니다. 댓글은 20개씩 표시하고 다음 페이지 존재 확인을 위해 최대 21건을 요청합니다.
3. 예전 버전의 무제한 댓글 조회가 차단되는 점을 고려해 새 사이트 확인 후 [규칙을 배포](https://firebase.google.com/docs/rules/manage-deploy)합니다. 명령은 `firebase deploy --only firestore:rules --project hoduthread`입니다.
4. [App Check 설정](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider)을 사용할 때는 Firebase에서 웹 앱을 등록하고 GitHub Actions 저장소 변수 `PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY`에 공개 사이트 키를 넣어 사이트를 다시 빌드합니다. 정상 요청이 검증되는지 확인한 뒤 콘솔에서 강제 적용합니다. 비밀 키를 넣으면 안 됩니다.

댓글 15초 간격과 응원 중복 방지는 브라우저 단위입니다. 서버 규칙은 글 ID 형식과 데이터 유효성을 검사하며 실제 게시 여부나 사용자별 빈도까지 보장하지 않습니다. 공개 쓰기 사용량을 모니터링하고 예산 알림을 설정하세요. 사용자별 강제 제한이 필요해지면 인증 또는 서버 측 처리를 추가합니다.
