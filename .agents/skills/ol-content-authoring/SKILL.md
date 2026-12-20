---
name: ol-content-authoring
description: Create or revise BIWOOM Markdown and assets in the Obsidian vault under content/.
---

# BIWOOM Content Authoring

Latest update: 2026-12-20.

BIWOOM is published from `biwoom/biwoom.github.io` at `https://biwoom.github.io/`. Use vault-relative Markdown links in authoring. The registry keeps root routes.

## Editorial purpose

- 비움은 승가공동체의 가르침과 돌봄, 불자들의 보시에 힘입어 이어 온 연구와 번역을 공개하는 독립 프로젝트다. 안내와 블로그에서 운영자의 개인 신분과 이력 공개를 피한다. 운영 배경을 설명할 때 [운영 및 기여](../../../content/pages/support.md)를 기준으로 삼는다.
- 독자가 원문과 맥락을 찾아볼 수 있게 확인한 판본과 위치를 남긴다. 전승이나 해석이 여럿이면 그 차이를 밝히고, 번역·해설·각색의 성격을 구분한다. 처음 읽는 사람도 이해할 수 있는 문장을 쓰며 기존 자료의 오류와 깨진 출전 링크도 돌본다. [비움 소개](../../../content/pages/brand.md)
- 별도 이용 조건이 없는 비움 자체 제작 자료에 CC0 1.0을 적용한다. 외부에서 받은 문헌과 번역·삽화는 공개 전에 출처와 재배포 조건을 확인하고 자료별 권리 표시를 보존한다. [CC0 안내](../../../content/pages/cc0.md)

## 공통 발행 4.0.0

기존 소개 ID를 재사용한다. 인간책임자가 문헌·편과 단계를 지정한 공개 지시가 곧 승인이다. 현재와 향후 모든 문헌의 편마다 단계별 최신판만 문헌 목록·판 선택·대조에 표시한다. 같은 단계에서는 주기와 공개 번호를 숫자로 비교하고 R은 가장 최근 마감 차수를 따른다. 주기·단계·공개 번호를 생략하지 않는다. 공개판을 만들 때 문헌별 이전판 목록도 생성한다. 판 선택에는 비움의 단계별 최신판 링크만 둔다. 이전판 고정 주소와 구절·각주 링크는 상단 ‘이전판 목록’의 해당 판으로 이동한다. 이전판 본문과 각주는 GitHub 고정 커밋에서 제공하며 리더 본문은 생성하지 않는다. 추가 결재 없이 해당 판을 만들어 공개 저장소에 저장하고 비움사이트에 연결한다. 역경·준비·시험 지시만으로는 공개하지 않는다. D0은 원문 표시·재배포가 허용된 전사판이다. D1·D2·D3는 연구본, D4·D5·R은 검수본이다. D3는 교차감수와 토론을 마친 D2 문안이다. D4·D5 기명 확정과 R 편집 마감을 유지하고 D4에는 ‘한국어 윤문 전’을 표시한다. 자료별 권한과 검색 범위를 대조한다. [대조 기록](../../references/publication-alignment.md)

문헌 소개의 `libraryKind`는 `text` 또는 `literature`다. `seriesIds`에는 기존 저술 모음 ID만 쓴다. 기존 문헌의 ID·주소·권리와 기존 번역을 보존한다. 신규 소개와 준비된 주소 대장만 작성하고 신역 본문과 태그는 [공통 연동 매뉴얼](../../references/biwoom-translation-integration-manual.md)에 따라 승인된 판에서 가져온다.

## Workflow

For translation projects, read the [역경프로젝트 공통 연동 매뉴얼](../../references/biwoom-translation-integration-manual.md) before onboarding a work, adding editions or restoring a registration. Use the existing project registry. Keep the work introduction in `content/text` and load verified publications through the shared reader.

1. Read `.agents/references/biwoom-content-management-manual.md` and `ol-core/src/content.config.ts` before changing authoring rules.
2. Use `content/` as the existing Obsidian vault. Do not install a CMS or edit personal `.obsidian` state.
3. Keep the four existing translation sets in [translation-archive](https://github.com/biwoom/translation-archive). Edit the work introductions here. Use the [archive procedure](../../references/biwoom-translation-integration-manual.md#기존-번역-보존본) for corrections. Never restore the 685 files to the vault or edit generated cache entries. Place new local library works in `text/category/work/section/document.md`, including 불전문학. Preserve earlier story IDs and redirects. Keep BLOG in `blog/series/category/post.md` (or a per-post folder/index.md) and public permanent pages under `pages/`.
4. Korean author-facing names are supported. Use optional numeric prefixes for order, such as `001.중관부`. Keep code and internal guide filenames ASCII.
5. Prefer title/H1 and body only. `index.md` introductions and YAML are optional. Number-only filenames require an H1 title.
6. Use the optional fields supported by the current schema/validator for exceptions only. Never add old hierarchy/order/entity/ontology fields or `prefixTags`. Tags are optional plain string arrays such as `tags: [수메다, 수밋따]`; classification prefixes and singular `tag` are not supported.
7. Use `_drafts/` for unpublished work. Public menu documents are public by default, with explicit `published: false` preserved. Nonpublic intros hide descendants.
8. Preserve dates, rights and provenance. Give the source, edition and location as available in body prose. 불전문학 covers source texts, traditions and translations. 이야기카드 contains audience-facing stories under `content/article/`; preserve article IDs and illustration references. Confirm third-party terms before distribution and retain component-level notices in published ebooks. Keep restricted research, review and approval records outside the publishable repository. Defaults live in `site-config.mjs` and app config in `ol-core/src/lib/site-config.ts`.
9. Keep shared images in `content/media/` with ordinary document-relative links. The first subfolder is the gallery category; root files are 미분류. Optional category index.md files hold multiple `## [Image title](relative-image-path)` sections whose bodies are rendered in image modals; retain sample indexes in the three existing categories and validate category-local targets/duplicates. Update references when moving files. The auxiliary /media/ gallery is linked from the home 미디어&ebook preview tab and the footer, without per-image content records or main-menu entries. Put listable PDFs/images/HTML directly in a material section. Put supporting files in `assets/` or `_assets/` and use relative Markdown links. Do not add DESIGN keys or generated URLs.
10. Vault-relative paths are canonical NFC via shared paths helpers; physical NFD names remain supported without renaming sources or normalizing prose. Preserve `content-registry.json`. Moves with unchanged content retain identity; moved-and-edited files may require `npm run content:move -- old new` before preparation. Do not silently assign a replacement URL to a known moved document.
11. Use shared DocumentTags for document-only optional tags below the title, without series inheritance. Series tag menus/modals are retired; BLOG tags filter alongside years/pagination. Do not create real tab switching; section buttons link to the first item, with expandable full lists.
12. BLOG series/category index.md holds title/description, optional thumbnailAsset and publication state; metadata is excluded from post counts/RSS. Each category belongs to one series. Optional series `## 읽는 순서` ordered relative post links override oldest-first order; keep TOC/previous-next identical. Preserve the empty essay series until the user adds content.
13. Follow [Local verification](../../../AGENTS.md#local-verification). For prose edits, review the diff and prepare affected registry metadata. Use `npm run check:content` for paths, metadata, links, assets or publication changes. Build for new routes or generated output that needs verification. Use `npm run typecheck` when the change affects typed code or templates. Do not commit generated output or upload unless requested.

[기본 문서와 블로그 포스트](../../references/biwoom-content-management-manual.md#비움-기본-문서와-블로그-포스트)는 비움 소개 v1.31과 같은 시점의 기본 문서 네 편을 먼저 읽고 쓴다. 실제 자료와 작업에서 주제를 정하고, 필요한 배경과 전문 용어를 쉬운 한국어로 설명한다. [블로그 포스트 집필 기준](../../references/biwoom-content-management-manual.md#블로그-포스트-문체)

교정 시 [폐기한 작성 방식](../../references/biwoom-content-management-manual.md#폐기한-작성-방식과-교정-기준)을 대조한다. 가상 일화·대화·제보, 감정을 짐작하는 문답과 실천 과제로 끝맺는 구성을 금지한다. 직접 인용은 원문과 출전을 확인하고, 요약·번역·해석과 구별한다. 제목부터 수정 이력까지 확인하고 근거가 되는 링크를 보존한다.

For 불전문학 documents, use optional `personTags`, `placeTags`, and `topicTags` for canonical names alongside ordinary `tags`. Declare variants under `aliasTags.person`, `aliasTags.place`, or `aliasTags.topic` for a canonical name listed in the same document. See the authoring manual for the example and public index rules.

## 이야기카드

- Follow the [story-card specification](../../context/biwoom-story-card-specification.md) for layout and the HTML template. Keep the full Markdown article under its category or series. Reuse its stable `id` for an optional HTML card.
- Save one `.html` per article directly in `content/article/html/`. Set `data-article-id` and `data-card-date` on the single marked card article. Preserve alt text and edition or chapter links. The site uses shared CSS and extracts only the card.
- Use WebP for new or replacement illustrations in web cards. Keep the original artwork and preserve transparency in the WebP. Link to the WebP in `content/illustration/` from the card HTML. Use complete card PNGs for sharing and distribution.
- Keep unfinished articles at `published: false`. If an article is recommended, change or remove its recommendation before unpublishing it. Update `content/article/index.md` for curated recommendations. The home and card-menu carousels select up to five public HTML cards by card date. Only the card-menu hero falls back to the latest public article when no eligible HTML exists. Keep the source links in the reader because both carousels link the entire card to the reader.
- When changing card links or metadata, use `npm run check:content`. When changing card selection, rendered placement, or which assets are published, verify the affected home and card-menu output and article links in a fresh build. Use `npm run check:built` for changes that affect shared generated output.

## 수정 변경사항

### 2026-12-20 — 비움 소개 v1.31 복구

기본 문서와 블로그에서 가상의 일화와 발언을 금지하고 실제 출전과 풀이를 구별하도록 했다.

### 2026-12-17 — 이전판 목록

단계별 최신판만 리더에서 열고 이전판 주소는 해당 판의 목록 항목으로 연결한다.

### 2026-12-17 — 단계 지정 공개

책임자의 단계 지정 지시로 발행하고 전사판·연구본·검수본의 근거와 태그를 대조하도록 정리했다.

### 2026-12-17 — 중앙 관리와 발행판 대조

중앙 지시, 공개 저장소와 사이트의 승인 범위 및 3자 대조 절차를 구분했다.

### 2026-12-17 — 공통 공개 규격 4.0.0

공통 발행 문헌을 다룰 때의 작업 기준과 확인 경로를 추가했다.

### 2026-12-17 — 기본 문서와 블로그 포스트

일상의 사례로 비움의 정체성과 역경 원리를 설명하고, 문헌별 사례와 시스템 절차를 분리하도록 했다.

### 2026-12-16 — 기존 번역 보존과 증분 빌드

기존 번역과 사이트에서 집필하는 문헌을 구분했다.

### 2026-12-13 — 역경문헌 연결

새 역경문헌 등록과 공개판 갱신 전에 확인할 매뉴얼을 지정했다.

### 2026-12-11 — 운영 배경 표기

- 공개 안내와 블로그의 운영 배경은 승가공동체와 불자들의 도움을 중심으로 설명한다.

### 2026-11-28 — 변경 영향별 검증

- 문구 교정, 콘텐츠 구조 변경, 공개 출력 변경에 필요한 검사 범위를 구분했다.

### 2026-11-28 — 블로그 포스트 문체

- 블로그 글은 자세하고 친절하게 설명하고, 친숙한 용어와 일상어를 사용하도록 정했다.

### 2026-11-28 — 집필과 공개의 취지

- 비움의 운영 배경을 원문에서 확인하고, 근거를 쉽게 따라갈 수 있는 집필과 자료별 권리 확인에 반영한다.

### 2026-11-27 — Home story cards

- Record the shared selection and the card-menu fallback.

### 2026-11-27 — WebP story-card illustrations

- Set WebP as the default for new and replacement web-card illustrations.

### 2026-11-27 — HTML story cards

- Document the path, stable ID, card date and validation workflow.

### 2026-11-26 — HUB editorial scope

- Record the distinction between STORY and HOME, component rights and the new manual path.

### 2026-11-25 — STORY structured tags

- Document the optional canonical lists and alias mappings for STORY bodies.

### 2026-11-25 — BIWOOM HUB

- Record the public path and keep the same vault authoring and registry conventions.

### 2026-11-11 — Unicode 경로

- NFC 경로 키와 원본 보존, macOS/Linux 레지스트리 검증 차이와 충돌 처리 규칙을 반영했습니다.

### 2026-11-11 — BLOG series

- Author BLOG under series/category folders with index metadata and optional reading order; preserve post URLs and the empty essay series.

### 2026-11-09 — Content / OL core separation

- Authoring uses content/ and implementation uses ol-core/; retain root npm commands, registry, configuration and dist output.

### 2026-11-09 — MEDIA image information

- Added category index.md authoring for multiple image titles/descriptions shown in gallery modals.

### 2026-11-09

- Current brand is Biwoom - 비움; production target is `https://biwoom.github.io/`.


### 2026-10-31

- Added the top-level STORY category folder; TEXT/STORY use category cards before series lists. Empty category folders may use `.gitkeep`.

### 2026-10-30

- Replaced legacy frontmatter/Entity/DESIGN authoring rules with the Obsidian folder-driven workflow.

## Move and publication checks

- Run explicit content:move before preparation for moved-and-edited documents; confirm the old file no longer exists and check older Markdown links after repeated moves. Cross-collection moves require deliberate canonical URL/redirect migration.
- Private per-document assets belong in a private index.md directory or _drafts; publicly shared attachments remain public.
- Commit prepared registry changes with the source. Use `npm run check:registry` when verifying the committed registry against HEAD.
