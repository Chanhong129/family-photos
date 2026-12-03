# 아기 사진첩

2026년 8월 14일에 태어난 딸의 사진을, 광고 없이 가족만 보고 올리는 앨범입니다. Cloudflare 무료 한도 안에서 돌아가게 맞춰 두었습니다.

화면은 .NET 9 Blazor WebAssembly PWA입니다. 휴대폰 홈 화면에 설치할 수 있고, 글자는 한국어입니다. Visual Studio 2022는 .NET 10을 타깃으로 잡지 못해서 **.NET 9**를 씁니다. Visual Studio 2022 17.12 이상과 .NET 9 SDK가 필요합니다.

## 구성

| 부분 | 역할 |
| --- | --- |
| `src/BabyAlbum` | Blazor WebAssembly PWA. 달력, 피드, 격자, 올리기, 설정 |
| `functions` | Cloudflare Pages Functions. 가족 암호 확인, R2 입출력, D1 기록 |
| Cloudflare R2 `baby-album` | 썸네일, 표시용 사진, 선택적 원본. 무료 10GB |
| Cloudflare D1 `baby-album` | 사진 정보, 좋아요, 댓글, 올린 기록 |
| Cloudflare Pages `baby-album` | 정적 파일 + Functions |
| `.github/workflows/deploy.yml` | `main`에 푸시하면 빌드 후 배포 |

사진 파일은 브라우저에서 먼저 줄입니다. 긴 변 약 2,000px, JPEG 또는 WebP, 300KB 안팎입니다. 서버에서 이미지를 다시 가공하지 않습니다. 표시용 파일은 Worker가 본문을 R2로 그대로 흘려보내서, 무료 플랜의 CPU 시간을 거의 쓰지 않습니다.

동영상은 아직 받지 않습니다. 데이터베이스의 `media_kind` 컬럼과 업로드 API의 `video` 분기가 나중에 넣을 자리입니다.

## 로컬에서 실행

필요한 것: .NET 9 SDK, Node.js 22.

```bash
cp .dev.vars.example .dev.vars
npm install
npm run dev
```

브라우저에서 <http://127.0.0.1:8788> 을 엽니다. 가족 암호는 `.dev.vars`의 `demo-family` 입니다. `npm run dev`는 Release로 발행한 뒤 Wrangler가 R2와 D1을 로컬에서 흉내 내며 페이지와 API를 같이 띄웁니다.

빈 앨범에 샘플 사진을 넣으려면, 서버가 켜진 다른 터미널에서:

```bash
npm run seed
```

샘플은 실제 아기 사진이 아니라, 달력과 피드가 비지 않게 만드는 색면입니다.

화면만 Visual Studio에서 고칠 때는:

1. `BabyAlbum.sln`을 엽니다.
2. 시작 프로필은 `http`입니다. F5를 누르면 <http://localhost:5173> 입니다.
3. 다른 터미널에서 `npm run dev:api` 로 API만 8788 포트에 띄웁니다.
4. 개발 빌드는 `appsettings.Development.json` 때문에 API를 `http://127.0.0.1:8788` 로 부릅니다.

HTTPS 프로필은 두지 않았습니다. 페이지가 https이고 API가 http이면 브라우저가 요청을 막습니다. 배포된 사이트는 Pages가 https를 제공합니다.

`dotnet publish`를 하면 `wasm-tools` 워크로드가 없다는 안내가 나올 수 있습니다. 없어도 앱은 실행되고, 배포 워크플로도 같은 방식으로 발행합니다.

확인:

```bash
dotnet build BabyAlbum.sln
dotnet test BabyAlbum.sln
npm run test:exif
```

## 앱이 하는 일

처음 열면 최근 사진이 잠시 넘어가고, 그다음 가족 암호를 묻습니다. 암호는 이 기기에 기억합니다. Google 로그인 버튼은 화면에 있지만 꺼져 있습니다. 켤 자리는 `src/BabyAlbum/FeatureFlags.cs`와 `GoogleSignInPlaceholder`입니다.

본 화면 아래 탭은 달력(기본), 피드, 격자입니다.

- 달력은 월별입니다. 좌우로 밀면 달이 바뀌고, 사진이 있는 날은 썸네일이 보입니다. 8월 14일은 태어난 날로 표시됩니다. 날짜를 누르면 그날 사진이 나옵니다.
- 피드는 세로로 이어지고 좋아요와 댓글이 있습니다.
- 격자는 썸네일 타일입니다. 누르면 크게 봅니다.
- 위쪽 + 에서 여러 장을 고르거나, 바탕화면에서는 끌어다 놓습니다. 찍은 날짜는 EXIF가 있으면 그걸 쓰고, 없으면 올린 날입니다. 메모는 선택입니다. "원본도 함께 보관"을 켜면 줄이지 않은 파일도 남깁니다.
- 내려받기는 원본이 있으면 원본, 없으면 표시용입니다.
- 메뉴의 올린 기록에서 누가 언제 무엇을 올렸는지 봅니다. 용량 정리도 여기 기록됩니다.
- 설정에서 화면(밝게, 어둡게, 기기 설정)과 이 기기의 이름을 바꿉니다. 둘 다 이 브라우저의 localStorage에만 있습니다. 이름은 올린 사람, 좋아요, 댓글에 쓰입니다.

가족 암호가 없으면 API는 요청을 거절합니다. 실수로 암호를 빼먹어도 앨범이 공개되지 않습니다. 검사를 끄려면 `wrangler.toml`의 `ACCESS_CODE_DISABLED`를 `"true"`로 바꾸고 `main`에 푸시합니다. 그때부터는 주소만 알면 누구나 보고 올릴 수 있습니다.

표시용 사진 합계가 `STORAGE_LIMIT_BYTES`(기본 약 9.5GB)를 넘으면, 가장 오래전에 올린 표시용 파일부터 R2에서 지웁니다. 썸네일과 원본은 남습니다. 원본은 다른 곳에 백업해 둔다고 가정합니다. 설정 화면의 "오래된 표시용 사진 정리"도 같은 함수를 부릅니다. 구현은 `functions/_lib/prune.ts`입니다.

## Cloudflare에서 만들 것

계정 하나가 필요합니다. Workers, Pages, D1, R2의 무료 한도를 씁니다. R2를 처음 켤 때 결제 수단을 요구할 수 있습니다. 무료 한도 안이면 청구는 0원입니다.

이름을 아래와 다르게 지으면 `wrangler.toml`과 워크플로의 `--project-name`도 같이 바꿔야 합니다.

### 1. R2 버킷

대시보드 → R2 → 버킷 만들기.

- 이름: `baby-album`
- 위치: 자동, 또는 가까운 지역
- 공개 액세스(r2.dev)는 켜지 않습니다. 파일은 Functions를 통해서만 나갑니다.

### 2. D1 데이터베이스

저장소 루트에서:

```bash
npx wrangler login
npx wrangler d1 create baby-album
```

이름은 `baby-album`이고, `wrangler.toml`의 `database_id`는 `2ab85bf7-a71d-4b5d-8b59-a0b80cddd013`입니다. 데이터베이스를 다시 만들면 이 값도 같이 바꿉니다.

### 3. Pages 프로젝트

미리 만들 필요는 없습니다. GitHub Actions가 `wrangler pages project create baby-album --production-branch main`으로 만들고, 이미 있으면 넘어갑니다. GitHub 저장소를 Pages에 직접 연결하지 마세요. Blazor 빌드는 Pages의 기본 빌더가 하지 않고, Actions가 발행한 파일을 올립니다. 연결까지 해 두면 배포가 두 갈래가 됩니다.

바인딩(`DB`, `PHOTOS`)과 일반 변수는 `wrangler.toml`에 있습니다. 워크플로는 D1과 R2를 프로젝트에 붙인 뒤 `FAMILY_ACCESS_CODE` 시크릿을 넣고, 그 다음 배포합니다. 암호를 배포 후에 넣으면 이미 떠 있는 배포는 그 암호를 보지 못합니다.

### 4. API 토큰

대시보드 오른쪽 위 프로필 → API 토큰 → 사용자 지정 토큰 만들기.

권한:

- 계정 · Cloudflare Pages · 편집
- 계정 · Workers 스크립트 · 편집
- 계정 · Workers R2 Storage · 편집
- 계정 · D1 · 편집
- 계정 · 계정 설정 · 읽기
- 사용자 · 사용자 세부 정보 · 읽기

계정 리소스는 이 계정만 지정합니다. 토큰 문자열은 만들 때 한 번만 보입니다.

계정 ID는 대시보드 오른쪽 사이드바, 또는 Workers 개요에 있는 Account ID입니다.

### 5. GitHub 시크릿

저장소 Settings → Secrets and variables → Actions → New repository secret.

| 이름 | 값 |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | 방금 만든 토큰 |
| `CLOUDFLARE_ACCOUNT_ID` | 계정 ID |
| `FAMILY_ACCESS_CODE` | 가족이 입력할 암호. 영문, 숫자, 기호만. 4자 이상 64자 이하. 예: `hajun-2026` |

`FAMILY_ACCESS_CODE`를 비워 두면 배포는 되지만, 사이트의 암호가 비어 있는 동안에는 모든 조회와 업로드가 거절됩니다. 대시보드에서 Pages → `baby-album` → Settings → Variables and Secrets에 Secret으로 직접 넣어도 됩니다. 워크플로는 GitHub에 이 시크릿이 있을 때만 그 값으로 덮어씁니다.

### 6. 배포

`main`에 푸시하면 Actions가 다음을 합니다.

1. `dotnet publish` (Release, .NET 9)
2. Pages 프로젝트 `baby-album`이 없으면 `wrangler pages project create baby-album --production-branch main`으로 만듭니다. 이미 있으면 그 오류는 무시합니다.
3. `wrangler d1 migrations apply baby-album --remote`
4. `wrangler.toml`의 D1(`DB`)과 R2(`PHOTOS`)를 production과 preview에 붙입니다. 가족 암호 시크릿은 이 단계에서 건드리지 않습니다.
5. `FAMILY_ACCESS_CODE`가 있으면 production과 preview 시크릿으로 저장합니다. 줄바꿈은 붙이지 않습니다.
6. `wrangler pages deploy`로 업로드합니다. Pages는 배포하는 순간의 시크릿을 그 배포에 넣으므로, 암호는 반드시 배포 전에 있어야 합니다.
7. 배포가 바인딩을 덮어쓸 수 있어 D1과 R2만 한 번 더 붙입니다.

끝난 뒤 주소는 `https://baby-album.pages.dev` 형태입니다. 액션 로그의 deploy 단계에 나옵니다. 사용자 도메인은 Pages 프로젝트의 Custom domains에서 추가하면 됩니다. 코드 변경은 필요 없습니다.

휴대폰에서는 그 주소를 연 다음, 브라우저 메뉴의 "홈 화면에 추가" 또는 "설치"를 누르면 앱처럼 열립니다.

## 직접 하셔야 하는 일

코드와 워크플로는 저장소에 있습니다. 아래는 계정과 비밀이라 대신 만들 수 없습니다.

1. Cloudflare 계정을 만듭니다.
2. R2 버킷 `baby-album`을 만듭니다. 공개 액세스는 끄고 둡니다.
3. D1 데이터베이스 `baby-album`(`2ab85bf7-a71d-4b5d-8b59-a0b80cddd013`)은 만들어 두었고, `wrangler.toml`에 들어 있습니다.
4. API 토큰을 만들고 GitHub 시크릿 `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`를 넣습니다.
5. 가족 암호를 GitHub 시크릿 `FAMILY_ACCESS_CODE`로 넣습니다. 영문과 숫자, 기호만 됩니다.
6. 그 커밋을 `main`에 머지하고, Actions가 끝날 때까지 봅니다.
7. 나온 `pages.dev` 주소와 암호를 가족에게 전합니다. 각 사람은 처음 화면 다음의 암호와, 설정에 적을 이름(엄마, 아빠 같은)만 있으면 됩니다.

암호를 바꾸려면 GitHub 시크릿을 새 값으로 바꾼 뒤 `main`에 푸시해 다시 배포해야 합니다. 대시보드에서만 바꾸면 다음 배포 전까지 반영되지 않습니다. 이미 암호를 넣어 둔 기기는 새 암호를 다시 입력해야 합니다. 설정에서 "암호 지우기"를 누르면 그 기기만 풀립니다.
