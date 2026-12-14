# 비움 역경프로젝트 공통 연동 매뉴얼

문서 버전 v1.2 · 공개 규격 1.0.0 · 개발 시안 1.1.0 · 2026-12-14 · BIWOOM Astro / ol-core · [운영 사이트](https://biwoom.github.io/)

## 적용 범위

이 문서는 비움의 역경프로젝트를 새로 연결하거나 기존 프로젝트의 발행판을 갱신할 때 적용하는 정식 작업 규칙이다. 에이전트는 작업 전에 이 문서와 [콘텐츠 관리 매뉴얼](biwoom-content-management-manual.md)을 읽고 [등록 목록](../../ol-core/scripts/lib/translation-v1/projects.json)에서 기존 문헌과 중복되는지 확인한다. [데이터 규격과 개발 검사](translation-v1.md)는 기술 참고 자료다.

1. 비움 사이트의 `main`에서 현재 변경사항과 원격 상태를 확인한다. 사이트에 등록하기 전에 문헌 ID, 공개 저장소, 발행명과 커밋, 추가되는 편·판 및 기존 고정판 검증 결과를 확인한다.
2. 기존 수집기와 규격 검사를 재사용한다. 다른 데이터 형식, 내부 감수 자료 또는 미승인 자료를 우회 등록하지 않는다.
3. 등록 후 기본판·고정판·대조·각주·검색과 공개 범위를 검사한다. 작업 결과에는 변경한 등록 정보와 검증 결과를 남긴다. `main` 푸시는 자동 배포를 시작하므로 사용자가 요청한 범위에서만 전송한다.

## 공개판을 연결하는 순서

현재 등록한 자료는 『정토십요』 권두 5편 D1·D2다. [고정 커밋 680f3a8](https://github.com/biwoom/jungto-studies/commit/680f3a8f2e37daefb58dfdf65ae6c953fdb4a197)과 [최초 잠금 파일](../../ol-core/scripts/lib/translation-v1/front.lock.json)을 보존한다. 첫 발행 당시의 구절별 확인 기준은 [인계문서](jungto-reader-handoff.md)에 있다.

### 1. 저장소가 제공하는 파일 확인

- 사이트 루트에서 실행한다. 의존성은 `npm ci`로 준비한다. 최초 실행이나 등록 목록 변경 후에는 `npm run translation -- ensure`로 기존 등록판부터 준비한다. `npm run dev`와 `npm run build`도 사이트 생성 전에 이 작업을 수행한다.
- 저장소마다 `data/catalog.json` 한 개와 그 목록에 포함된 파일, `releases/발행명.json` 발행 확인서가 필요하다. 확인서에는 프로젝트·발행명·계약 버전·날짜·공개 범위·기본판·이용 조건·파일별 해시와 묶음 해시가 있어야 한다. `status=approved`와 일치하는 목록만 받는다. 원고의 `mode=candidate`만으로 공개를 판정할 수 없다. 시험 확인서, 개발 자료와 내부 감수 원고는 사용할 수 없다.
- 현재 [공통 판독기](../../ol-core/scripts/lib/translation-v1/reader.mjs)는 `FRONT/편번호` 구조, 구절 ID, 전사 B, 주기별 D1·D2 공동 제공 등 규격 1.0.0을 요구한다. 사이트는 일대일 번역만 표시한다. 다른 권·장 체계나 합치고 나눈 구절은 생산자와 규격을 먼저 확장하고 검증한다. 임의의 GitHub 문서나 번역 파일을 등록하지 않는다.
- `inspect`는 공개 Git 객체를 임시 폴더에서 읽고 승인 확인서와 일치하는 커밋, 해시, 편별 판 목록, 기본판과 최신판을 출력한다. 확인서가 여러 개면 발행명도 지정한다. 등록 목록과 사이트 캐시는 그대로 둔다.

~~~sh
npm run translation -- inspect biwoom/jungto-studies FRONT-C01-p001 680f3a8f2e37daefb58dfdf65ae6c953fdb4a197
~~~

### 2. 새 문헌을 한 번 등록

`content/text/분류/문헌/index.md`에 전체 문헌의 서지와 소개를 작성한다. 기존 문헌은 해당 소개를 재사용한다. `npm run prepare:content` 후 `content-registry.json`에서 해당 공개 문헌 소개의 ID를 찾는다. 판별 역문을 원고 폴더에 복제하지 않는다.

아래 명령의 대문자 변수는 실제 값으로 채운다. `ID`는 영문 소문자로 시작하는 영구 프로젝트명, `REPO`는 `소유자/저장소`, `RELEASE`와 `COMMIT`은 확인한 발행명과 40자리 커밋이다. `WORK_ID`는 소개 ID, `ORDER`는 문헌 내 1~9999 사이의 자료 순서, `PART`는 ‘권두’ 같은 자료 구분명이다. 저장소와 프로젝트 ID, 한 문헌의 구분 순서는 중복할 수 없다.

~~~sh
npm run translation -- inspect "$REPO"
npm run translation -- register "$ID" "$REPO" "$RELEASE" "$COMMIT" "$WORK_ID" "$ORDER" "$PART"
~~~

[등록 목록](../../ol-core/scripts/lib/translation-v1/projects.json)에 문헌과 잠금이 기록된다. 한 문헌에 여러 자료 묶음을 둘 수 있다. 구분 순서와 편 번호로 정렬하고 각 문서를 한 번 집계한다. 프로젝트 ID와 편 번호가 고정 주소를 결정한다. 최초 권두 5편은 기존 ID와 주소를 그대로 사용한다. 제목이나 발행판이 달라져도 프로젝트 ID와 편 번호를 바꾸지 않는다.

### 3. 기존 등록판을 갱신

~~~sh
npm run translation -- updates
npm run translation -- updates "$ID"
npm run translation -- upgrade "$ID" "$REPO" "$RELEASE" "$COMMIT"
~~~

`updates`는 등록 저장소의 기본 브랜치에서 확인한 발행 목록과 추가 판을 보고한다. 새 커밋이 있어도 `added`가 비어 있으면 추가된 판이 없다. 내용을 검토한 후 지정한 버전을 반영할 때만 `upgrade`를 실행한다. 기존 편이나 판의 삭제, 기존 고정판 파일·공통 자산의 변경은 거부한다. 정정은 새 판 번호로 추가한다. 새 등록과 갱신은 로컬 파일과 검증 캐시에만 적용한다. 운영 반영과 배포는 별도 승인이 필요하다.

### 4. 발행자가 제공하는 약어표 연결

약어표 등록은 선택 사항이다. 미등록 문헌은 공통 도움말과 해당 판의 판본 명칭을 유지한다. 등록한 표의 검증이 실패하면 오류에 표시된 프로젝트와 항목을 확인하고 빌드를 중단한다. 다른 발행판의 약어로 대체하거나 등록을 지워 통과시키지 않는다.

1. 발행자가 공개한 약어 커밋을 확인한다. [권두 약어 잠금](../../ol-core/scripts/lib/translation-v1/front-abbreviations.lock.json)을 본보기로 같은 폴더에 새 잠금 파일을 둔다. 파일명은 영문 소문자·숫자·하이픈에 `.lock.json`을 붙인다. 바깥 `project`와 `release`는 번역판과 같고, 바깥 `commit`은 약어 자료를 담은 전체 커밋이다. 경로는 `abbreviations/<발행명>.json`과 `abbreviations/schema.v1.json`이다.
2. 약어 발행자가 제공한 원본과 스키마를 Git에서 각각 확인한다. 승인된 공개 저장소 사본에서 아래 명령으로 원본 바이트를 확인하고 `sha256`과 `schema_sha256`을 기록한다. 재직렬화한 JSON은 사용하지 않는다. 표와 잠금의 `target`은 번역판 잠금의 `project`, `release`, `commit`, `receipt_sha256`, `package_sha256`, `catalog_sha256` 여섯 값과 일치해야 한다.

~~~sh
set -o pipefail
git show "$ABBR_COMMIT:abbreviations/$RELEASE.json" | shasum -a 256
git show "$ABBR_COMMIT:abbreviations/schema.v1.json" | shasum -a 256
~~~

3. 기존 프로젝트는 `projects.json`의 해당 행에 `"abbreviationsLock": "front-abbreviations.lock.json"`처럼 파일명만 추가한다. 새 프로젝트는 2절의 `register` 마지막 인자로 파일명을 덧붙일 수 있다. 같은 프로젝트를 중복 등록하지 않는다.
4. 약어만 바뀌면 해당 약어 잠금의 커밋과 두 해시만 갱신한다. 번역 확인서가 동일한 커밋을 번역판으로 승격하지 않는다. 번역판을 바꾸려면 새 대상을 가리키는 약어 잠금을 별도 이름으로 먼저 준비하고 3절의 `upgrade` 끝에 그 이름을 붙인다. 새 표가 준비되지 않았으면 기존 승인 조합을 유지한다.
5. 사이트 루트에서 `npm run translation -- ensure`를 실행한 뒤 5절의 검사를 진행한다. `check` 결과에서 두 커밋, 분류·항목 수, 편별 약어 수와 기본판·최신판을 확인한다. 첫 권두 발행의 번역 커밋은 `680f3a8f2e37daefb58dfdf65ae6c953fdb4a197`, 약어 커밋은 `592c294427eb2312faa6eaf096f5b38f1e49eef6`이다. 7분류 35항목 중 01~05편에 각각 21·28·25·26·27항목을 표시한다.

[약어 검증 모듈](../../ol-core/scripts/lib/translation-v1/abbreviations.mjs)은 별도 캐시 `.astro/translation-abbreviations/<소유자>/<저장소>/<발행명>/<약어 커밋>/`에 두 파일만 둔다. 번역 묶음의 파일 수와 해시 검사는 독립적으로 유지한다. `check`는 오프라인 검사이며 `ensure`는 누락된 캐시를 준비한다. 손상 시 `npm run translation -- sync`로 잠근 원본을 다시 받아 검증 후 교체한다. 검증 실패 시 기존 캐시를 보존한다. 잘못된 갱신은 등록 행과 두 잠금을 마지막 정상 조합으로 복원하고 `ensure`와 `check`를 다시 실행한다. 캐시와 시험자료는 커밋하지 않는다.

### 5. 리더·목록·검색 확인

~~~sh
npm run translation -- check
npm run translation:test
npm run check:content:fixtures
npm run typecheck
npm run build
npm run check:built
~~~

- `check`는 캐시에서 발행 자료와 문헌 ID를 검증한다. `ensure`는 없는 캐시만 잠금 커밋에서 복구한다. `sync`는 등록된 커밋을 다시 받아 검사한다. 손상된 캐시는 해당 커밋 디렉터리를 격리한 뒤 `ensure`로 복구한다. 이전 등록 상태로 돌아갈 때는 마지막 정상 등록 목록과 잠금 파일을 함께 복원한다.
- 개발 서버를 재시작한다. 홈 최근 문헌, 불교문헌 단계 필터, 서지와 자료 목록, 기본 주소, 고정 주소, 각주와 검색을 확인한다. 문헌 서지는 `index.md`에서, 판명·날짜·단계·자료 순서와 출처는 승인된 데이터와 등록 정보에서 가져온다.
- 발행자가 기록한 `catalog.units[unit].default`는 일반 주소의 열람 정책에 관계없이 검증한다. 해당 키가 `versions`에 있고 승인 확인서의 `default`와 일치해야 한다. 확인서는 공통 키 한 개 또는 모든 편 ID를 키로 둔 객체를 허용한다. 예컨대 `{"01":"C01/R1/p001","02":"C01/D2/p001"}`은 두 편짜리 발행의 예이다. 누락·불일치는 오류다.
- 프로젝트 행의 선택 항목 `readingPolicy`로 일반 열람과 검색 대상을 함께 결정한다. 생략하거나 `catalog`이면 검증한 발행 목록 지정판을 연다. 정토십요 권두는 `latest`로 등록했다. 편별로 주기, 단계(D1~D5 뒤 R), 같은 단계의 공개 번호 순으로 최신 공개판을 선택한다. 해당 편의 D3가 발행되면 그 편만 D3를 연다. 이때도 고정 주소와 날짜별 특별 발행 구성표의 선택은 바뀌지 않는다. `check`의 `catalogDefault`는 발행 목록 지정값, `default`는 사이트 일반 열람판, `latest`는 최신 공개판이다.
- 공개되지 않은 고정 주소는 404가 된다. 검색과 사이트맵에는 편마다 일반 주소만 싣고, 인용과 보관함에는 실제 읽는 판의 고정 주소를 남긴다. 약어표에 있는 단계만으로 판을 추가하지 않는다.
- 고정 주소 `/text/read/문서토큰/editions/C01/D1/p001/`은 기본판이 바뀌어도 D1을 연다. ‘판 선택’은 기준판을 바꾸고 ‘두 번역판 → 대조판’은 상대 판만 바꾼다. `?view=compare&compare=versions&against=C01%2FD5%2Fp001#FRONT-02-038`은 D5가 실제로 공개된 후에만 D5를 선택한다. 전사와 구절, 본문 역할이 일치하는 판만 짝을 이룬다. 변경 근거는 발행판이 기록한 직전 단계와의 관계를 표시한다.
- [판독 연결](../../ol-core/src/lib/translation.ts)은 [등록 모듈](../../ol-core/scripts/lib/translation-v1/projects.mjs)과 기존 [수집기](../../ol-core/scripts/lib/translation-v1/front-release.mjs)를 사용한다. `.astro/translation-v1/` 캐시는 원고에 포함하지 않는다. `translation:test`는 임시 Git 저장소에서 공개판 사본으로 검사한다. D3~D5·R1~R2와 정정판 선택 시험은 메모리에서 수행한다. 별도 개발 묶음의 본문 검사는 [규격 문서의 개발 전용 명령](translation-v1.md#개발용-모의-자료-시작하기)으로만 실행한다.

### 6. 판별 편집 소제목을 시험할 때

- 정식 수집은 1.0.0과 승인 확인서·파일 목록·번역판 잠금·약어 잠금을 계속 사용한다. 1.1.0은 발행 전 검증용이다. 실제 D3 등록에 앞서 양쪽이 계약과 검사 결과를 확정하고 확인서의 규격과 스키마 경로·해시를 대조한다. 등록된 프로젝트의 확인서 검사를 건너뛰거나 1.0.0 검증 실패 시 다른 판독기로 재시도하지 않는다.
- 소제목은 선택한 판의 `translation.jsonl`에 들어 있다. 별도 잠금이나 문헌 원고를 만들지 않는다. 소제목만 바꾼 경우에도 번역 파일과 명세·목록의 무결성을 확인한다. 줄바꿈이 바뀌면 역문과 각주 위치도 다시 대조한다. 원문·구절 ID·초기 D1·D2를 보존한다.
- [기술 안내](translation-v1.md)의 `translation:headings` 검사를 실행한다. 실제 10판 복원 결과와 성시 중각서 모의 6판 결과를 구분한다. 모의 자료·빌드 결과를 공개 등록 목록, 캐시, 검색 색인이나 인용 자료에 추가하지 않는다.

## 수정 변경사항

### 2026-12-14 — 판별 편집 소제목

정토십요의 최신 공개판 선택, 특별 발행과 고정판의 보존, 편집 소제목의 개발 검사 절차를 명시했다.

### 2026-12-14 — 프로젝트 약어표와 기본 열람판

프로젝트별 약어 잠금의 등록·교체·복구와 승인 확인서에 따른 편별 기본판 선택 절차를 추가했다.

### 2026-12-13 — 공통 연동 규칙 제정

기존 규격 안내에서 프로젝트 등록, 갱신, 복구와 검증 절차를 이관했다. 새 프로젝트와 후속 발행판에 공통으로 적용한다.
