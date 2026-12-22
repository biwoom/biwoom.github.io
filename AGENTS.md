# AGENTS.md

## Project

비움(BIWOOM)은 불교의 가르침을 읽고 사유하며, 그 지혜를 오늘의 삶에서 실천하도록 돕는다. 불교문헌의 연구와 번역을 나누는 독립 프로젝트로, 승가공동체의 가르침과 돌봄, 불자들의 보시에 힘입어 이어 온 성과를 누구나 읽고 활용할 수 있도록 공개한다. 운영자가 자료와 사이트 관리를 맡으며, 보시의 뜻과 사용 목적에 맞는 재원의 일부를 연구·번역·콘텐츠 제작과 웹 운영에 사용한다. [운영 및 기여](content/pages/support.md)

- **개방성.** 공개 자료는 가입이나 기여 여부와 관계없이 누구나 읽을 수 있게 한다. 별도 조건이 없는 비움 자체 제작 자료에 CC0 1.0을 적용하고, 제3자의 권리와 자료별 표시를 존중한다. [CC0 안내](content/pages/cc0.md)
- **자발성.** 읽고 실천하고 나누는 일도 참여다. 오류 제보, 자료 제공, 번역·검수, 창작·교육, 기술 협력을 각자의 여건에 따라 환영한다. 제안은 정확성, 프로젝트 방향, 이용 조건과 운영 여건을 살펴 검토한다. [문의 및 제안](content/pages/contact.md)
- **책임성.** 원전과 실제 판본·출전을 확인하고 번역, 해석, 각색과 불확실한 내용을 구분한다. 읽기 쉬운 한국어를 쓰고 학술적 맥락을 보존한다. 새 자료와 함께 기존 자료의 교정과 보존, 검색·모바일 열람·접근성의 개선을 돌본다. 콘텐츠 수와 체류 시간보다 독자가 필요한 자료를 찾아 자기 삶과 연결할 수 있는지를 우선한다. [비움 소개](content/pages/brand.md)

The Astro site serves Buddhist texts, translations, research, story articles, posts, media and ebooks. Publish to `https://biwoom.github.io/` through GitHub Actions in `biwoom/biwoom.github.io`. OL names the internal core.

- Use 불전문학 for source texts, traditions and translations, and 이야기카드 for stories written for a general audience. Link an article to the actual edition, chapter, verse or translation when available. The wordmark opens `/`.
- For editorial direction, see the sibling `biwoom-docs/BIWOOM_기획문서/` collection. Follow the 2026-11-26 integration decision and the code for the deployed architecture and implemented behavior.

## Browser Testing

- 사용자가 별도로 명시적으로 요청하기 전에는 로컬 웹브라우저를 열거나, 이미 열린 브라우저·탭을 조작하여 사이트 열람·스크린샷·UI/시각 테스트를 수행하지 않는다. 인앱 브라우저, 컴퓨터 사용 도구와 헤드리스 브라우저 자동화를 이용한 로컬 사이트 테스트도 같은 제한을 적용한다.
- 일반적인 구현·수정·검증·빌드·커밋 요청은 브라우저 테스트를 허용한 것으로 해석하지 않는다. 기본 검증은 필요한 CLI 검사·타입 검사·빌드·생성 파일 및 링크 확인으로 수행하며, 브라우저 화면 점검은 사용자가 담당한다.

## 작업 기준과 역경프로젝트 연동

- 경론과 불전문학은 권·품·장 등 문헌의 목차 순서에 따라 한 편을 한 번만 싣는다. 편마다 발행한 초역본(D1)·검토본(D2)·감수본(D5)·공개본(R)을 이 순서로 표시하며, 단계별 최신판의 주기·단계·발행 번호와 고정 주소를 제공한다. 문헌 개요와 단계별 집계, 목록, 리더기는 같은 발행 범위를 사용한다. 제목과 검색은 최신 주기의 가장 앞선 단계로 연결하고, 다음 편과 이전 편에서는 읽던 단계가 있으면 유지한다. 없으면 이동할 기본판을 안내한다. 자료 목록의 제목과 판별 링크는 해당 판 하나를 연다. 읽기·학습 설정은 기억하되 대조는 대조 버튼이나 대조 주소, 원문·상대판 구절 링크로 열 때만 적용한다. 번역판끼리는 구절 대응을 검증한 경우에만 대조한다.
- 『담마빠다이야기』 374편은 초역본 C01/D1/p002와 검토본 C01/D2/p001을 제공한다. 종전 초역본 주소 C01/D1/p001은 같은 문안인 검토본으로 연결한다. 『마하붓다왐사』는 인계한 239편만 초역본으로 표시한다. 제1~6장 선행본은 철회했으며 종전 검토본 주소는 인계한 문안으로 연결한다.
- 문서 태그는 편 ID별로 한 번만 색인하고 대표 주소로 연결한다. 같은 태그의 다른 편은 유지한다. 모든 판에서 본문을 렌더링하기 전에 YAML 메타데이터를 분리한다. 인물·장소·주제는 문서 태그로, 이칭은 검색용으로 제공한다.

- [역경 단계와 판본명](.agents/references/translation-terms.md)을 적용한다. 초역본, 검토본, 감수본, 공개본 순이며 세부 설명은 AI-초역본, AI-검토본, 인간-감수본이다. 신역본은 별도 계열이다. 교차감수는 이력으로 남긴다. 사람의 기명과 편집 마감 범위를 확인하고 게시 여부와 구분한다.
- 인간책임자가 문헌·편과 단계를 지정한 공개 지시가 곧 승인이다. 현재와 향후 모든 문헌의 편마다 단계별 최신판만 문헌 목록·판 선택·대조에 표시한다. 같은 단계에서는 주기와 공개 번호를 숫자로 비교하고 R은 가장 최근 마감 차수를 따른다. 주기·단계·공개 번호를 생략하지 않는다. 공개판을 만들 때 문헌별 이전판 목록도 생성한다. 판 선택에는 비움의 단계별 최신판 링크만 둔다. 이전판 고정 주소와 구절·각주 링크는 상단 ‘이전판 목록’의 해당 판으로 이동한다. 이전판 본문과 각주는 GitHub 고정 커밋에서 제공하며 리더 본문은 생성하지 않는다. 추가 결재 없이 해당 판을 만들어 공개 저장소에 저장하고 비움사이트에 연결한다. 역경·준비·시험 지시만으로는 공개하지 않는다. D0은 원문 표시·재배포가 허용된 전사판이다. D1·D2·D3는 연구본, D4·D5·R은 검수본이다. D3는 교차감수와 토론을 마친 D2 문안이다. D4·D5 기명 확정과 R 편집 마감을 유지하고 D4에는 ‘한국어 윤문 전’을 표시한다. 기존 정토십요 권두 01~05편의 C01 D1·D2 p001 10판은 ‘시범본 · 예외 공개 · 인간 전편 감수 전’을 명시하고 명세, 고정 주소와 당시 규칙을 보존한다. 다른 편·주기·정정판에 예외를 확대하지 않는다.
- 『삼론현의』는 초역본·검토본 각 19편과 한문 162구절을 제공한다. 철회한 신역본 SL13의 등록 정보는 보존 자료 검사에만 사용한다. 이전판 페이지를 만들지 않는다. 『아비달마장엄』은 [공통 원문 명세](ol-core/public/translation/editions/sources/CHIM/manifest.json)의 티베트어 전사 1,435구절을 초역본·검토본 32쌍에 연결한다.
- 편별로 공개된 판 중 주기, 단계(D0~D5, R), 공개 번호가 가장 앞선 한 판을 일반 주소와 검색에 연결한다. 이전 판의 태그와 고정 주소, 발행 당시의 설명을 보존한다.

- 별도 요청이 없으면 이 저장소의 `main`에서 작업한다. 작업 전 브랜치, 미커밋 변경과 원격 상태를 확인하고 기존 작업을 보존한다. GitHub 전송은 사용자가 요청할 때 수행한다.
- **새 역경프로젝트 연결, 기존 공개판 추가·갱신·복구 작업을 시작하기 전에 반드시 [비움 역경프로젝트 공통 연동 매뉴얼](.agents/references/biwoom-translation-integration-manual.md)을 읽고 따른다.** 해당 문서가 사이트 연동 절차의 기준이다. [데이터 규격과 개발 검사](.agents/references/translation-v1.md)는 기술 검증에 사용한다.
- 종전 중앙 작업실의 최초 역경 지시와 모델 이용 권한, 공개 지시의 범위를 구분한다. 기본 종료점인 D3 준비는 실제 교차감수로 집계하지 않는다. 세 곳을 함께 검토할 때는 [3자 대조 기록](.agents/references/publication-alignment.md)을 따르고 공개 CI와 비공개 검사를 분리한다.
- 개인 역경실에서 인계한 네 문헌은 `biwoom.edition/2`와 [공통 연동 매뉴얼](.agents/references/biwoom-translation-integration-manual.md)의 v1.17을 적용한다. 원고 지문, 대조 범위와 인용 주소는 `ol-core/scripts/check-personal-editions.mjs`로 확인한다.
- 중앙 발행 프로젝트의 신규 공개판은 `biwoom.publication` 4.0.0을 사용한다. 문헌 소개 `index.md`에 `libraryKind: text` 또는 `libraryKind: literature`를 명시하고 필요 시 기존 저술 모음의 `seriesIds`를 쓴다. 소개와 함께 준비한 주소 대장의 영구 ID를 사용한다. `npm run translation -- publication inspect`로 승인된 커밋을 확인한 뒤 `register`로 [projects.json](ol-core/scripts/lib/translation-v1/projects.json)에 한 행만 추가한다. 후속 발행은 `updates`와 `upgrade`로 해당 행만 갱신한다.
- [기술 검사](.agents/references/translation-v1.md)에 따라 엔진과 사이트의 스키마·검증기 바이트를 맞춘다. 신규 판은 지정된 단계의 완료 기록과 태그를 확인한다. 구판의 고정 주소, 최초 출전, 승인 당시 경고, 공통 공개 파일 1과 기존 번역을 지킨다. 원문·대조·검색·다운로드는 검증된 대응과 권리 범위에서만 제공한다. 승인·지문·권리·원본 오류는 등록과 배포를 중단한다.
- `BIWOOM_V4_FIXTURES`는 임시 비 Git 사본의 모의 시험에만 사용한다. 운영 등록·캐시·CI에 시험 자료를 섞지 않는다. [0~5단계 결과](.agents/references/publication-v4-verification.md)는 실발행 승인을 뜻하지 않는다.

- 공통 리더의 ‘읽기 설정’은 문헌 목차 옆 아이콘으로 여닫는다. 980px 이하에서는 접고, 더 넓은 화면에서는 펼쳐 시작한다. 편의 기본판과 다른 단계의 현행판을 열 때만 기본판의 단계와 연결 주소를 표시한다. 공개판 미연계 문서는 하단 판별 카드와 단계표를 생략한다.
- 경론과 불전문학 리더는 상단 탭에 모든 파트를 표시한다. 왼쪽 문헌 목차와 모바일 목차에는 현재 파트에 속한 문서만 빠짐없이 표시한다. 불전문학 본문 하단에서는 목차 링크를 중복하지 않고 파트 경계를 넘어 이전·다음 문서로 이동한다.

## Current Architecture

- Repository root remains the Astro/npm execution root. Authoring lives in `content/`; implementation lives in `ol-core/src/`, `ol-core/scripts/`, and `ol-core/public/`. Root `astro.config.mjs`, package files, `site-config.mjs`, and `content-registry.json` remain in place; output stays `dist/`.
- Define filesystem paths in `ol-core/scripts/lib/paths.mjs`, anchored to the module location rather than process.cwd(). Vault-relative keys use NFC Unicode and POSIX separators: use normalizeContentPath/relativeContentPath for keys and contentFile for physical source lookup. Normalize legacy registry keys/series/category paths and aliases without changing IDs, URLs, dates, hashes or redirects; reject conflicting normalized paths. Do not rename vault files or rewrite prose to fix normalization. Load Markdown using glob() with an absolute content base. Keep registry keys relative to the vault (text/..., story/..., blog/...); a physical vault move must not change IDs, URLs, dates or hashes.

- `content/` is both the content source and the user's Obsidian vault.
- Home, TEXT, BLOG and the translation guide share the landing header and footer. All desktop and mobile headers read 불교문헌 (`/text/`) and 역경안내 (`/translation/`) from `ol-core/src/data/nav.ts`. Keep 블로그 (`/blog/`) in the footer. Preserve the existing menu visibility of cards, news, media, ebook and blog series. `pages` holds visitor-facing permanent documents.
- The 이야기카드 catalog remains available at `/articles/`. Label the `/series/` navigation and index 이야기카드 시리즈. Keep `/stories/<id>/`, `/series/`, `/topics/`, `/tags/`, `/categories/` and `/saved/` working for existing links and bookmarks. Article sources use `content/article/` and their illustrations use `content/illustration/`. Publish articles with explicit `published: true`. Keep stable article IDs and the browser bookmark storage key. Share reading controls with the libraries. Use Noto Serif KR for article titles and prose. Preserve article metadata and publish only illustrations referenced by public articles.
- Visitor documents under `content/pages/` and the 기여 및 협력 page at `/partners/` share the landing header and footer. Visitor document prose uses Pretendard Variable. The footer links 문의 및 제안 and 운영 및 기여 open `/pages/contact/` and `/pages/support/` respectively.
- 홈 디자인 기준은 인접 저장소의 `biwoom-docs/home-sample-design/biwoom-home-a-revised.html`이다. 공통 메뉴의 불교문헌·역경안내 입구, 최근 공개 문헌, 역경 단계표, 프로젝트 운영일지, 운영 원칙 순으로 표시한다. 문헌 목차 주소, 문서 수, 등록일, 운영일지 목록은 공개 원고에서 가져온다.
- Optional story-card HTML lives directly in `content/article/html/`. Match one `<article class="story-card">` per file to an existing Markdown `id` with `data-article-id` and set `data-card-date` as YYYY-MM-DD. Use the shared card CSS and publish only the extracted card and assets linked to public articles. On /articles/, 오늘의 이야기 shows up to five eligible cards by card date, to the right of the hero introduction above 760px and below it at narrower widths. Rotate every five seconds only when multiple cards are available. Keep direct reader links, pause controls for multiple cards, and visible arrows that are disabled for a single card. Without eligible HTML, show the latest public article in the card menu. When enabled, the home page shows 오늘의 이야기카드 below the preview tabs using the same five-card selection and shared controls. Show two cards from 1024px up and one below it. Rotate by one card every five seconds when more cards exist than fit on screen. Keep previous and next arrows usable when two cards are visible and disable them for one card. Omit the home section without eligible HTML. Recommended stories use the configured public IDs in `content/article/index.md`. On `/articles/`, desktop list previews open below the navigation on the right. Below 1024px on `/articles/`, insert the preview across the grid after the selected card’s row and scroll the page so the panel starts 20% down the visible viewport. Other card catalogs use the bottom dialog. See [비움 이야기카드 설계 문서](.agents/context/biwoom-story-card-specification.md).
- 세계불교뉴스는 `content/news/json/<호-ID>.json`의 주간 승인본을 빌드에서 읽는다. 초안과 검수 표지는 공개 저장소 밖에 둔다. `/news/`는 발행일 기준 최신호, `/news/archive/`는 최신호를 제외한 발행호 목록, `/news/<호-ID>/#<기사-ID>`는 영구 열람 주소다. 기사 순서는 승인된 `items` 배열을 따른다. 홈 뉴스가 활성화되면 최근 업데이트 아래에 최신호의 주요 기사 최대 세 건을 데스크톱 3열과 모바일 1열로 표시하고, 각 카드를 `/news/#<기사-ID>`로 연결한다. [주간호 추가·정정 절차](.agents/references/biwoom-content-management-manual.md#세계불교뉴스)
- Keep the website story-card layout and text in HTML. Use WebP for new or replacement card illustrations, preserving the original assets and any transparency. Use complete card PNGs for sharing and distribution.
- Vault CMS, Front Matter, and Decap CMS are not used.
- Local library manuscripts and introductions live in `content/text/`. Keep the logical category → work → part → item structure. The 685 archived translations are owned by [biwoom/translation-archive](https://github.com/biwoom/translation-archive). Keep the four work introductions here and preserve every archive key in the registry. Do not copy manuscripts into the vault, assign D/R stages or change publication IDs. Use the [archive procedure](.agents/references/biwoom-translation-integration-manual.md#기존-번역-보존본). Keep translation and research independent. Preserve legacy `story-` IDs. Use the work introduction’s `libraryKind`. Keep the two historic literature IDs as a fallback in `ol-core/scripts/lib/library-works.mjs`. The old `/story/` and `/hub/story/` URLs redirect to current targets with query and fragment support.
- TEXT categories are 중관부, 반야부, 정토부, 선어록, 아비달마부, 유가부, 화엄부, 인명부, 대승부, 니까야, ordered 001–010. Each has a lowercase index.md introduction; preserve the existing 중관부/대승현론 content and identities. 정토부의 정토십요는 기존 시리즈 목차로 유지한다. 정토십요 391편은 2.0 발행 목록의 편별 소속·편차로 연결한다. 독립 문헌 24종만 목록과 종수에 포함하고 공통 자료 19편은 시리즈에만 둔다. 권두 5편은 제1요 『불설아미타경요해』에 둔다. The seven literature categories follow as 011–017.
- `/text/` uses the v1.1 C design with bibliography, search, category filter, sorting, `#literature`, recent documents and publication guidance. Show a work once. Derive category and edition choices from public works and display them in custom listboxes. Keep all seven stages visible. Share the stage definitions with `/translation/`. The guide describes the process across projects. D (Development) indicates translation and review progress. R (Release) identifies the completed cycle. A human instruction naming the edition authorizes publication to the repository and site. Use the same verified per-stage publication counts on the home page, catalog and work overview. Derive source links in the bibliography from the registered projects for each work. Keep individual passage examples in the research guide. The literature tab opens `/text/literature/` with one card per literary work linking to its bibliography. List individual documents within the work only. Keep `/text/#literature` as the work overview. `/text/categories/` lists categories with public works. Retain empty category sources and their direct URLs. `/text/tags/` is the literature tag directory.
- Use the translation-v1 project registry and the existing locked `front-release.mjs` sync/check with `loadPublished(pin)` and `readerDocument()`. Retired legacy FRONT is a test fixture only. Do not restore its publication, history, or routes. Only approved, pinned public data enters the site. Keep development and review inputs separate. Validate historical receipt fields against the catalog. Use the latest published edition per unit for all unversioned reading and search. Keep 1.1 heading simulations outside the 1.0 release pipeline. Keep the latest edition and the explicitly selected edition independent. Validate optional `abbreviationsLock` against the pinned translation and fail the build on registered table errors. Index the canonical URL once and preserve fixed links, warnings and references for all editions. Compare only aligned versions. See [연동 매뉴얼](.agents/references/biwoom-translation-integration-manual.md).
- TEXT category `index.md` files are category metadata, with authored title/description and canonical category URLs; exclude them from readers, series lists and document counts. Private category intros hide descendants/assets. The 불전문학 categories are 붓다전기, 전생이야기, 고승전기, 가르침과 일화, 설화와 전승, 구법과 순례, 시와 게송. 마하붓다왐사 is under 붓다전기 and 담마빠다이야기 is under 가르침과 일화. Future works are added by the user.
- 불교문헌 홈과 카테고리 목록·상세는 `LibraryIndex.astro`의 제호·표·모바일 배치를 공유한다. 문헌정보 상단은 C형 서체와 리더 시안의 두 칸 구성을 따른다. 문헌 서지와 실제 발행 범위를 표시하고, 단계 기록이 없으면 ‘단계 미연계’로 둔다. 하단 자료 목록은 모든 분량에서 한 페이지에 표시하고 각 자료 구분을 기본으로 닫는다. 검색은 일치하는 구분을 열고 초기화하면 이전 상태를 복원한다. 리더의 목차 링크는 현재 자료 위치를 펼친다. 예전 페이지별 목차 URL은 이 위치로 이동한다. 태그 목록과 상세에는 실제로 공개 태그가 있는 문헌의 범위를 안내한다.
- Use `TextLibrary.astro` and `TextReader.astro` for all library works. Share `ReaderToolbar`, `ReaderBody`, document-reader, reader-tools and reader-drawer behavior; do not duplicate Markdown/footnote interpretation or restore retired graph/Entity layouts. TEXT work/document accents are slate blue; gold stays on TEXT menu/category pages and document footnote emphasis. In study mode the document list and document TOC default open at >=1360px and closed below that width; opening both gives desktop list/body/aid columns; one set of aid nodes becomes modal below 1360px. On TEXT document scroll, site header/work/part navigation scroll away; the reader toolbar and opened side panels stick at viewport top. Preserve focus-mode restoration and the single font slider. BLOG retains its dedicated list/detail layout.
- 경론과 불전문학은 [공개 번역문서 공통규격](.agents/references/biwoom-content-management-manual.md#공개-번역문서-공통규격)을 적용한다. 정토십요 서문을 기준으로 소제목과 역문을 표시한다. 번역자가 덧붙인 설명은 역주로 연결한다. 원문은 허용된 대조 자료에서 읽는다. 종전 원문 코드블록은 보존판 지문 검증에만 쓴다.
- TEXT/STORY body/footnote emphasis (em/i) uses self-hosted SIL Gentium 7.000 real italic faces for Latin/combining marks, including romanized Pali. Keep Korean/upright/original/code typography and the shared font slider unchanged; never rewrite authored Pali to fix rendering. Preserve the unmodified WOFF2 assets and OFL license under ol-core/public/fonts/gentium; no browser test without the user's explicit request.
- Literature starts in 독서 mode with the panels closed. Other texts start in 학술 mode. Only validated parallel texts offer 대조. Preserve the current segment, edition and aid state when switching. Never infer sentence alignment from a Markdown fence.
- TEXT/STORY right aid docks share ReaderPanelResize and reader-panel-resize: drag the article/panel boundary or use the keyboard separator at >=1360px. Default 300px, range 240–520px with at least 480px for the article; retain the 780px prose cap. Share the saved preferred width across readers, restore it before paint, and retain it through temporary viewport constraints, panel switching, focus and modal transitions. Cancel interrupted drags and hide the handle in modals/print.
- BLOG uses `content/blog/series/category/post`: each category belongs to exactly one series. 불교의 세계 → 교학; 수행-몸과 마음 돌보기 → 수행; 상상공장 → 디자인·인포그래픽; 비움제작일지 → 비움·일지. 에세이-삶의 쉼표 intentionally has only its introduction until the user adds categories/posts. Keep per-post folders/attachments together; preserve IDs/URLs/dates/rights and rebase relative links when moving.
- 블로그 포스트는 비움 소개 v1.31에 근거해 실제 문헌·연구·번역·운영 경험을 차분한 존댓말로 쓴다. 필요한 배경과 용어는 처음 읽는 사람도 이해할 수 있게 설명한다. [블로그 포스트 집필 기준](.agents/references/biwoom-content-management-manual.md#블로그-포스트-문체)
- BLOG `/blog/` uses compact post rows; `/blog/series/` randomizes the four non-journal covers and asymmetric sizes once before paint, with a fixed journal section below. Mobile uses one column. Series detail uses an ordered TOC; category detail uses its authored introduction and posts. Keep series and category pages available by their existing URLs. While blogSeries is off, omit series discovery from the post index, readers and site search. Preserve previous posts and their attachments in `content/blog/_drafts/`.
- BLOG series/category `index.md` supplies title/H1, description/first paragraph, optional thumbnailAsset and published state; classify these as metadata, never posts/RSS/recent-post/statistics. Private intros hide descendants/assets. Optional series `## 읽는 순서` ordered Markdown links override oldest-first reading order; unlisted public posts follow by date. Use that order for the default TOC and previous/next. Reject duplicate category labels across series, duplicate reading-order links and cross-series membership. No tag inheritance.
- 이야기카드와 블로그의 시리즈 상세는 공통 목차를 사용한다. 모든 상세 목차에 ‘순서대로’와 ‘최신순으로’를 바로 표시한다. 글이 두 편 이상이면 기본 읽는 순서와 그 역순을 전환할 수 있다. 목차 번호, 처음부터 읽기 링크와 개별 글의 이전·다음 링크는 기존 읽는 순서를 따른다.
- DESIGN/NET and Entity/Ontology systems are retired. Their useful assets/prose have been migrated to ordinary TEXT material. Do not recreate their schemas or linking layers.

## Content Rules

- 비움 기본 문서와 블로그의 기준은 `050c0a4`의 비움 소개 v1.31, 운영 및 기여 v1.11, 문의 및 제안·CC0 안내 각 v1.3이다. 2026-12-17 개정본의 가상 일화·대화·제보, 독자의 감정을 짐작하는 문답, 생활 과제로 끝맺는 구성과 출전 삭제를 금지한다. 원문·번역·해석을 구별하고 인용은 실제 출전과 대조한다. 자료별 현황과 절차는 문헌정보와 역경안내에서 관리한다. 새 글과 수정 원고는 설명문·본문·링크·수정 이력까지 [집필 기준](.agents/references/biwoom-content-management-manual.md#비움-기본-문서와-블로그-포스트)에 따라 검토한다.
- Authors may write Markdown without YAML. Title priority: optional `title` override → first H1 → descriptive filename.
- Derive hierarchy and order from folders/files. Parse numeric prefixes such as `001.Name`, hide the prefix in labels, and accept numeric-only filenames when an H1 supplies the title.
- In literary document display titles, hide compound chapter numbers such as `01-01-2` when the H1 or filename-derived title repeats the filename prefix. Keep explicit `title` overrides and source Markdown.
- Korean author-facing folder and document names are allowed. Keep code filenames and route implementation files ASCII.
- 경론·문학 문헌 폴더의 `index.md`에 원제(`originalTitle`), 원제 언어(`originalTitleLang`), 한 줄 서지(`bibliography`)와 소개(`description`)를 기록한다. 상세 서지는 문단·목록으로 작성한다. 서지 표와 수동 문헌 목차를 작성하지 않는다. [문헌 작성 예시](.agents/references/biwoom-content-management-manual.md#경론문학-문헌의-서지정보)
- 공개 역경문헌의 `index.md`는 필수다. 문헌 개요, 서지정보, 번역 저본과 참조 문헌, 일러두기, 약어 및 기호, 자료 목록 순으로 제공한다. [공통 연동 매뉴얼](.agents/references/biwoom-translation-integration-manual.md)의 문헌 안내 규칙을 새 편과 판에도 적용한다. 마지막 두 본문 항목은 리더기의 ‘일러두기·약어’와 공유한다. 번역판을 등록하지 않은 일반 자료 모음은 소개 파일을 생략할 수 있다.
- `_drafts`, `_templates`, dotfolders, and `.obsidian` must not appear in public content or search. `assets`/`_assets` are auxiliary files, not item cards.
- Public menu documents are public by default; preserve explicit `published: false`. A nonpublic series intro hides its descendants.
- Tags are optional plain string arrays, e.g. `tags: [수메다, 수밋따]`; do not use classification prefixes or singular `tag`. Do not reintroduce `prefixTags`, `entities`, `relations`, or `tagAliases`.
- Literature documents also accept optional `personTags`, `placeTags`, `topicTags` and `aliasTags`. Write canonical names in the typed lists and record variant spellings under `aliasTags.person`, `aliasTags.place` or `aliasTags.topic` for canonical names used in that document. Index only public literature documents, group results in existing series order, and report conflicts between canonical names and aliases within the same type.
- Keep provenance and notes in body text. Record the source, edition and location as available, and distinguish translation, interpretation and retelling. Preserve document-specific rights exceptions and confirm redistribution terms for any third-party text, translation, image, font or file before publication.
- `_drafts` and `published: false` control site output. Keep restricted research, review and approval records in access-controlled storage outside the publishable repository.
- Private index.md directories exclude their attachments from deployment. `_assets` is the only underscore-prefixed attachment exception. Publicly shared attachments remain public; keep private per-document attachments in private index folders or `_drafts`.
- Introduction canonical URLs equal library URLs. Deleted sources must not be restored or redirected to unrelated material; retain registry history and render redirects only to current public targets.
- Source schema/normalized data: `ol-core/src/content.config.ts`. Shared interpretation: `ol-core/scripts/lib/content.mjs`. Share these rules with validation instead of maintaining divergent defaults.
- Restore a missing registry from Git; `prepare:content -- --init` is only for new vaults. Commit prepared registry changes with content; CI runs `check:registry`. First-publication preparation dates use Asia/Seoul.
- `content-registry.json` is durable source metadata, not disposable build output. Commit it with content changes. It preserves URLs, first-publication preparation dates, previous paths and hashes.
- EBOOK is an auxiliary `/ebook/` download library currently hidden from homepage and footer navigation. Use `content/ebook/category/book/`: top-level folders are ordered categories and each child folder is one book with optional index.md bibliography, cover and EPUB/PDF files. Show category/count filter buttons above the ebook list, intersecting search and format filters; retain empty public categories and hide descendants of private categories. Publish only books eligible for the library's CC0 policy. Verify redistribution rights for all components and retain any separately licensed material's notices in the book and its bibliography. EBOOK has no individual routes/registry records; exclude private/draft packages and publish only selected cover/download assets.
- `content/media/` is the shared public asset namespace. The auxiliary `/media/` gallery remains accessible by direct URL, with its home and footer entries hidden. Derive image categories from the first subfolder (numeric prefixes only order); root images are 미분류. Keep original assets under `/generated/content/media/`, generated previews under `/generated/media-gallery/`, and no per-image documents/frontmatter/registry records. Optional category index.md files hold multiple `## [Image title](relative-image-path)` sections; use each section body as modal Markdown information and its title as the card/modal title. Missing information falls back to filenames; validate existing category-local image targets and duplicates. Keep metadata refresh independent of preview caching.
- Keep source attachments inside the vault. Use relative Markdown links; the shared remark plugin resolves them. Unsupported Obsidian wikilinks/blocks must not be described as working.
- Use `site-config.mjs` for shared fixed settings and `ol-core/src/lib/site-config.ts` in app code. `SITE_URL` sets the production origin. Do not restore retired DESIGN environment variables.
- Use shared `DocumentTags.astro` to display only the current document’s optional tags below its title. Series tag controls/modals are retired. BLOG tag buttons filter exact tags together with year archives and shared pagination.

## Preservation and Verification

- Preserve existing unpublished states, dates, rights, body text and assets when migrating content. Review `.agents/references/content-migration-inventory.json` for the original migration mapping.
- Keep Astro at the root using `SITE_URL` from `site-config.mjs`. Use root routes such as `/text/` in public links and metadata. `sitePath` maps older internal links to the root, and the build emits compatibility redirects under `/hub/`. Preserve registry IDs, URLs, dates and existing path keys.
- Run `npm run archive -- ensure` before offline checks on a new checkout. Keep verified sources separate from derived caches. Source errors stop builds. Invalidate dependent results when processing rules, templates, navigation or edition inputs change. For changes to incremental builds compare `npm run build:full` with a repeat `npm run build` and run `npm run check:built`. See the [design and plan](.agents/references/translation-archive-plan.md).
- Keep `dist/`, `.astro/`, `node_modules/`, and `ol-core/public/generated/` out of commits. Do not edit generated assets as source.
- Do not alter the user's `.obsidian` state. Personal workspace and plugin files are ignored.
- Historical ATLAS/media archives may have been deleted by the user. Preserve those deletions; do not restore them.

### Local verification

변경분과 영향 범위를 보고 필요한 검사만 고른다. 같은 작업의 자잘한 수정은 모아서 확인한다. 완료할 때 실제로 확인한 범위를 기록한다.

- **저장소 문서·스킬·README 전용 이미지**는 변경분, Markdown 링크, 파일 경로, 스킬 형식을 점검한다.
- **작은 CSS 변경**은 대상 선택자, 우선순위, 반응형 조건을 확인한다. 결과 확인이 필요하면 해당 페이지에 반영된 CSS나 로컬 HTTP 응답을 검사한다. 공통 스타일이나 빌드 결과에 미치는 영향이 불분명하면 정적 빌드로 확인한다.
- **콘텐츠**의 문구만 고치면 원고 변경분을 확인하고 레지스트리에 영향을 주는 경우 `npm run prepare:content`로 ID·주소·날짜 보존을 확인한다. 경로, 메타정보, 링크, 자산, 공개 범위를 바꾸면 `npm run check:content`를 사용한다. 변경한 로더·필터·리더 로직은 해당 회귀 검사로 확인하며, 영향이 넓으면 전체 회귀 검사를 실행한다. `npm run check`는 콘텐츠 검사와 전체 회귀 검사가 모두 필요할 때 사용한다.
- **타입과 템플릿**에서 TypeScript, Astro 표현식·props, 스키마 등 타입 검사가 확인할 수 있는 부분을 바꾸면 `npm run typecheck`를 실행한다.
- **라우트·리디렉션, 배포 설정, 공개·검색·자산 생성 규칙**은 `npm run build`로 확인한 뒤 변경이 반영된 `dist/`를 검사한다. HTML·CSS·스크립트의 합성 결과를 확인해야 하는 경우에도 빌드한다. 변경 범위에 따라 생성된 페이지·링크·RSS·사이트맵·robots를 확인하고, 사이트 전체 출력이나 공통 렌더링에 영향이 있으면 `npm run check:built`를 사용한다. 빌드에서 `check:content`를 실행하므로 같은 변경분의 콘텐츠 검사는 한 번이면 충분하다. 빌드와 전체 회귀 검사가 함께 필요하면 `npm run check:content:fixtures`를 추가한다.
- 레지스트리를 변경했다면 콘텐츠와 함께 커밋하고, 커밋된 HEAD와의 일치가 필요한 검증에는 `npm run check:registry`를 사용한다. 배포 CI 검사는 `.github/workflows/deploy.yml`을 따른다. 브라우저 점검은 위 Browser Testing 규칙을 따른다.

## Continuity and Skills

- Before major work read `.agents/context/current-state.md`, `.agents/context/decisions.md`, and recent `.agents/context/work-log.md` entries.
- Authoring manual: `.agents/references/biwoom-content-management-manual.md`.
- Refactor guide: `.agents/references/obsidian-content-refactor-guide.md`.
- Update current state when architecture/status/risks change, decisions for durable choices, and work-log after meaningful implementation/documentation work. Keep records concise.
- Use `$ol-content-authoring` for content, `$ol-doc-maintenance` for guidance, `$ol-deploy-check` for deployment-related changes, and `$ol-github-upload-log` for requested GitHub uploads.
- Upload requests perform only the requested push. Do not automatically add work-log commits, wait for Pages, or inspect Actions unless explicitly requested.

## 수정 변경사항

### 2026-12-25 — 정토십요 편차와 판별 공개

『정토십요』를 기존 시리즈에 모으고 독립 문헌 24종과 공통 자료의 집계, 저본 및 두 판의 연결 기준을 반영했다.

### 2026-12-22 — 판별 대조와 원문 범위

삼론현의의 공개 범위와 아비달마장엄의 공통 원문 연결 방식을 갱신했다.

### 2026-12-22 — 공개 번역문서 공통규격

정토십요 서문과 기존 번역에 공통 구절 형식, 판별 각주와 원문 대조 방식을 적용했다.

### 2026-12-22 — 리더의 문헌 목차

불전문학도 경론과 같이 현재 파트의 글만 문헌 목차에 표시한다.

### 2026-12-20 — 비움 소개 v1.31 복구

기본 문서와 블로그에서 가상의 일화와 발언을 금지하고 실제 출전과 풀이를 구별하도록 했다.

### 2026-12-17 — 이전판 목록

이전판 고정 주소로 본문을 열던 예외를 폐지하고 문헌별 ‘이전판 목록’으로 연결한다.

### 2026-12-17 — 단계 지정 공개

책임자의 단계 지정 지시로 발행하고 전사판·연구본·검수본의 근거와 태그를 대조하도록 정리했다.

### 2026-12-17 — 중앙 관리와 발행판 대조

중앙 지시, 공개 저장소와 사이트의 승인 범위 및 3자 대조 절차를 구분했다.

### 2026-12-17 — 공통 공개 규격 4.0.0

소개 기반 등록, 승인판의 허용 범위와 모의 시험 격리 기준을 추가했다.

### 2026-12-17 — 삼론현의 첫 편 수정 시범판

삼론현의 신역 첫 편의 일반 주소와 검색을 C01/D2/p002에 연결하고, C01/D2/p001의 고정 주소와 당시 주석을 보존한다.

### 2026-12-17 — 기본 문서와 블로그의 집필 원칙

문헌과 역경 절차가 바뀌어도 유효하도록 비움의 정체성과 역경 철학을 중심으로 쓰는 기준을 정했다.

### 2026-12-16 — 기존 번역 보존과 증분 빌드

기존 번역의 정본과 주소 보존, 외부 입력 검증과 증분 빌드 대조, 불전문학의 공용 목차를 명시했다.

### 2026-12-16 — 삼론학 문헌별 공개판

삼론학 총서의 문헌별 등록과 첫 편 D2 시범판의 한계를 명시했다.

### 2026-12-15 — 정토십요 v0.10과 권두 시범본

두 차례 인간 감수와 협의, D4·R 발행 범위와 기존 10판의 예외 표시를 명시했다.

### 2026-12-15 — 연구본과 최신연구본

편별 D3 마감 뒤 D1·D2·D3 공동 공개와 D2 명칭, 연구본의 노출 원칙을 정했다.

### 2026-12-15 — 인간 감수자의 역할과 단계명 정정

D3와 D5의 단계명에 항상 ‘인간’을 표시한다. D1·D2의 감수 전 안내와 D4의 협의 주체를 명시하고 정토십요 권두 약어표 제3판을 연결했다.

### 2026-12-15 — 전편 감수의 주체

단계명과 담당자를 구분하고 단독 표시 기준을 정했다. 정토십요 권두 약어표 제2판을 연결했다.

### 2026-12-14 — 문헌 목록과 문헌정보의 공개 범위

홈과 문헌 목록에서 단계별 공개 편수를 같은 기준으로 집계한다. 문헌정보에는 프로젝트별 자료 출처를 연결하고 구절 대조 사례는 연구자 안내서에 둔다.

### 2026-12-14 — 판별 편집 소제목

정토십요 편별 최신판 열람과 소제목 시안의 개발 전용 검증 범위를 명시했다.

### 2026-12-14 — 프로젝트 약어표와 기본 열람판

연동 시 발행자가 지정한 기본판을 유지하고 프로젝트별 약어 잠금을 검증하도록 명시했다.

### 2026-12-13 — 리더의 문헌 탐색과 도구

불전문학의 전체 목차, 화면 너비별 도구의 기본 상태와 공개판 미연계 문서의 표시 기준을 반영했다.

### 2026-12-13 — 기본 작업 브랜치와 연동 매뉴얼

기본 작업 브랜치를 `main`으로 정하고 역경프로젝트 연결 전 확인할 정식 규칙을 지정했다.

### 2026-12-13 — 역경프로젝트 공통 연동

- 등록한 공개판의 최신판 선택, 고정 주소 유지와 대조 가능 범위를 명시했다.

### 2026-12-13 — 홈 역경안내와 문헌정보

- 홈과 불교문헌의 공통 단계표, 문헌별 서지·판 선택과 목차 탐색 기준을 반영했다.

### 2026-12-13 — 역경안내 범위와 불전문학 탭

- 공통 역경 원칙과 문헌별 사례를 구분하고 D·R의 뜻, 작품별 카드와 문헌정보의 연결 방식을 명시했다.

### 2026-12-13 — 공통 메뉴와 역경안내

- C형 색인과 A형 안내 페이지의 적용 범위, 공통 메뉴 관리 위치와 공개판 필터 기준을 반영했다.

### 2026-12-13 — 문헌 탐색과 자료 목록

- 카테고리 공통 디자인과 자료 목록의 기본 닫힘, 태그 대상 문헌 안내 기준을 기록했다.

### 2026-12-13 — 불교문헌 통합과 공개판 리더

- v1.1의 통합 경로, 공통 리더와 공개판 사용 기준을 반영했다. 운영 전환과 배포는 별도 승인을 따른다.

### 2026-12-11 — 비움의 운영 배경 표기

- 공개 안내와 블로그에서 운영자의 개인 신분과 이력 공개를 피하고, 운영 배경은 승가공동체의 가르침과 돌봄, 불자들의 도움으로 설명한다.

### 2026-12-11 — 홈 랜딩 디자인

- 홈의 디자인 기준과 공개 문헌·운영일지의 데이터 연결을 기록했다.

### 2026-11-29 — 세계불교뉴스

- 공통 뉴스 메뉴와 승인 JSON 기반 주간호의 입력·출력 규칙을 추가했다.

### 2026-11-28 — 변경 영향에 따른 로컬 검증

- 변경으로 생길 수 있는 문제에 맞춰 콘텐츠·타입·빌드 검사 범위를 고르는 기준을 정했다.

### 2026-11-28 — 시리즈 목차 정렬

- 이야기카드와 블로그의 상세 목차에서 읽는 순서와 역순을 선택할 수 있게 했다.

### 2026-11-28 — 블로그 포스트 문체

- 처음 읽는 독자에게 자세하고 친절하게 설명하고, 친숙한 용어와 일상어를 사용하는 문체를 기본으로 정했다.

### 2026-11-28 — 비움의 운영 배경과 원칙

- 운영 및 기여 안내와 상설 문서를 바탕으로 운영의 책임 주체, 보시의 취지, 개방성·자발성·책임성 및 작업 판단 기준을 반영했다.

### 2026-11-27 — 비움프리뷰탭 배치와 홈 좌우 화살표

- 사이드바 탭을 균등 배치하고 우측 패널의 썸네일 아래에 메뉴별 특징을 정리했다. 홈 이야기카드는 두 장이 모두 보일 때도 좌우 탐색을 제공한다.

### 2026-11-27 — 비움프리뷰탭과 홈 이야기카드

- 홈의 메뉴 소개와 공개 자료 집계, 비움 소개를 여섯 탭으로 통합했다. 홈 헤더는 카드·경론·문학 순서이며, 프리뷰 아래에 반응형 이야기카드 캐러셀을 둔다.

### 2026-11-27 — 오늘의 이야기 캐러셀

- 히어로의 최신 HTML 카드 최대 다섯 장을 5초 간격으로 전환한다. 목록 미리보기는 카드 탐색 메뉴 아래에 배치한다.

### 2026-11-27 — 이야기카드 WebP 삽화

- 웹용 이야기카드는 HTML을 유지하고, 새로 추가하거나 교체하는 삽화에는 WebP를 기본으로 쓴다.

### 2026-11-27 — 불교경론 대형 문헌

- 자료 규모에 따라 정적 목차를 생성한다. 생성본 검사에서 자료 목록, 좌측 목차, 본문 목차와 한문 검색 파일 크기를 기록한다.

### 2026-11-27 — 이야기카드 HTML 제작과 운영

- 기록한 설계 문서를 `.agents/context/`에 두고, 공개 Markdown 연결과 카드 날짜·추천 설정, 히어로 배치 기준을 문서화했다.

### 2026-11-26 — Unified BIWOOM site

- Consolidate the root site and document libraries. Preserve existing routes and expose the public stories through a home card.

### 2026-11-26 — Korean navigation and library names

- Name the primary links 홈, 경론, 문학. Use 불교경론 and 불전문학 for the libraries and retain the established routes and collection IDs.

### 2026-11-26 — BIWOOM HUB identity and operating guidance

- Align service roles, editorial and rights guidance, public branding, and local deployment checks with the BIWOOM plans and the current HUB.

### 2026-11-25 — STORY translation releases

- Replaced the earlier Maha Buddhavamsa editions and Dhammapada Stories chapters with the two translation-project releases in their respective categories.

### 2026-11-25 — STORY structured tags

- Added optional person, place, topic and alias fields, tag search, and series-grouped STORY tag pages.

### 2026-11-25 — BIWOOM HUB

- Adopt the HUB name and repository, deploy under `/hub/`, and connect the HUB header to the existing root site reserved for HOME.

### 2026-11-15 — Empty TEXT/STORY category lists

- Hide categories without a public work/series from list cards, filters and displayed counts; preserve category sources and direct pages.

### 2026-11-13 — TEXT/STORY menu views

- Added work-first menu roots, category page tabs and three recent reader links.

### 2026-11-12 — Pali italic typography

- Added shared Latin-only Gentium italic typography for romanized Pali in reader prose and footnotes, preserving Korean text and authored sources.

### 2026-11-12 — TEXT category introductions

- Added the ten planned TEXT categories and their introductions while preserving the existing Madhyamaka work and reusing shared category metadata handling.

### 2026-11-12 — Browser testing requires an explicit request

- 사용자의 별도 명시 요청 전에는 브라우저 실행·탭 조작·스크린샷·브라우저 기반 테스트를 수행하지 않도록 규정했다.

### 2026-11-12 — STORY 이야기불교 categories

- Added seven category introductions, moved existing editions to 붓다전기 with preserved identities, and shared TEXT/STORY category metadata handling.

### 2026-11-12 — Reader aid panel sizing

- Add shared desktop boundary dragging, accessible keyboard sizing and persistent TEXT/STORY aid width without changing modal content or prose.

### 2026-11-11 — STORY original blocks

- Extend the shared TEXT original-passage renderer/toggle/typography to STORY documents, without changing authored content.

### 2026-11-11 — Unicode path stability

- Canonicalize source/registry/loader/link/asset keys to NFC across macOS and Linux; preserve identities and native filenames, and keep strict registry checks.

### 2026-11-11 — BLOG series

- Added series/category/post hierarchy, index metadata, separate post/series pages, randomized asymmetric covers, category introductions and sequential post navigation. Keep the essay series empty.

### 2026-11-09 — Content / OL core separation

- Moved the unchanged Obsidian vault to content/ and source/scripts/public to ol-core/. Kept root npm commands, configuration, registry and dist/ output; centralized paths and updated asset cache/ignore rules.

### 2026-11-09 — MEDIA image information

- Added category-level index.md image-link sections and Markdown information in gallery modals; retain the three sample indexes as authoring references.

### 2026-11-09 — EBOOK categories

- Added top-level EBOOK categories, category/count buttons and combined filters. Keep the user-requested sample category and book.

### 2026-11-09 — Biwoom - 비움

- Brand: `Biwoom - 비움` (English: Biwoom, Korean: 비움). Production target: `https://biwoom.github.io/`; preserve the repository, root routes and no Astro base.
- BLOG brand category is `005.비움`; preserve document identities/dates and historical BORIDO records. Existing symbols remain, with `biwoom-mark-*` filenames.
- GitHub Pages Custom domain must be empty for the default domain; local code changes do not update hosting settings.


### 2026-11-08 — EBOOK

- Added the auxiliary ebook library, folder-based package authoring, CC0 policy and footer-only navigation.

### 2026-11-08

- Production is `https://borido.org/`; retain the existing repository, root routes and Actions deployment. DNS/HTTPS remain external configuration.

### 2026-11-07

- Added academic TEXT work/document layouts and shared reader behavior, slate-blue accents, desktop docking/mobile modals and focus mode.

### 2026-11-06

- Added the six BLOG source category folders and URL-preserving move guidance.

### 2026-10-31

- Added top-level STORY categories and shared TEXT/STORY category-card navigation.

### 2026-10-30

- Updated for Obsidian authoring, folder-derived TEXT hierarchy, minimal optional YAML, ordinary assets, stable registry and retired graph/menu systems.
