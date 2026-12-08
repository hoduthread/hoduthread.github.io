# 호두의 뜨개 스레드 (HoduThread)

Astro + Tailwind CSS로 만든 **호두의 뜨개질 성장기 로그** 정적 블로그입니다.
GitHub Pages(`https://hoduthread.github.io/`)에 바로 배포할 수 있도록 구성되어 있습니다.

## 주요 기능

- **홈 성장 대시보드 (`/`)**: 뜨개질 D+일수, 누적 완성작/진행 중/써본 실 종류/사용 실 볼 수 요약, 현재 진행 중(WIP) 진행률 카드
- **작품 로그 (`/projects`)**: 상태(`진행 중` · `완성` · `푸르시오` · `보류`) 및 종류(`대바늘` · `코바늘`) 즉시 필터링, 작품별 **뜨개 스펙 카드**, 가벼운 기법 태그, 사진 클릭 시 확대(라이트박스)
- **실 · 도구 기록장 (`/stash`)**: 써본 실의 부드러움·보풀·재구매 후기, 실로 뜬 작품 연결, 보유 바늘·부자재 정리
- **소개 & 타임라인 (`/about`)**: 지금까지 기록한 작품을 시간순으로 모아보는 성장 타임라인

## 로컬 실행

```bash
npm install
npm run dev
```

브라우저에서 `http://localhost:4321`로 접속해 확인할 수 있습니다.

## 내 정보로 커스터마이징하기

1. `src/data/site.ts`: 블로그 소개, 뜨개 시작일(`knittingStartDate`) 등 수정
2. `src/data/tools.json`: 보유 중인 바늘·부자재 목록 수정

## 새 기록 추가하기

`templates/` 폴더의 템플릿을 복사해 사용하면 편리합니다.

- **새 작품 로그**: `templates/project-template.md` → `src/content/projects/YYYY-MM-작품명/index.md`
  - 같은 폴더에 사진을 넣고 `cover: "./cover.jpg"`처럼 연결하면 빌드 시 자동 최적화됩니다.
- **새 실 노트**: `templates/yarn-template.md` → `src/content/yarns/실이름.md`

## GitHub Pages 배포 방법 (`https://hoduthread.github.io/`)

```bash
git init
git branch -M main
git add .
git commit -m "Initial commit: 호두의 뜨개 스레드"
git remote add origin https://github.com/hoduthread/hoduthread.github.io.git
git push -u origin main
```

푸시 후 GitHub 리포지토리 → **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 선택하면, 이후 `main`에 글을 푸시할 때마다 자동 빌드·배포됩니다.
