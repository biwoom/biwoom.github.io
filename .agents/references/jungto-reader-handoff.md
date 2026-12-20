# 『정토십요』 공개 데이터로 비움 리더기 개편하기

> 2026-12-20 · [현행 단계와 판본명](translation-terms.md)을 따른다. 아래의 시점별 단계와 표기는 당시 기록이다.

**개발 인계 v1.1 · 2026-12-15 · BIWOOM (비움) · `biwoom/biwoom.github.io` · Astro / ol-core**

[비움사이트](https://biwoom.github.io/) · [공개판 원자료](https://github.com/biwoom/jungto-studies/tree/680f3a8f2e37daefb58dfdf65ae6c953fdb4a197/data) · [발행 확인서](https://github.com/biwoom/jungto-studies/blob/680f3a8f2e37daefb58dfdf65ae6c953fdb4a197/releases/FRONT-C01-p001.json) · [연동 명령과 모의 자료](translation-v1.md) · [사이트 운영 지침](../../AGENTS.md)

이 문서는 2026년 12월 13일 공개한 권두 5편 D1·D2의 최초 연동 기록이다. 아래의 작업 상태와 수치는 첫 발행 시점을 기준으로 읽는다. 2026년 12월 15일 이후의 공개·등록에는 [공통 연동 매뉴얼](biwoom-translation-integration-manual.md)을 적용한다. D1부터 R까지 모두 연구본이며 D2의 명칭은 ‘동일 계열 AI 재검토본’이다.

> **다음 작업의 첫 목표**
>
> 불교경론 → 정토부 → 『정토십요』 → 성시 중각서에서 D2를 열고, `FRONT-02-038`을 읽다가 원서주 여섯 개를 차례로 확인한 뒤 D1과 비교한다. 판을 바꾸거나 각주에서 돌아와도 같은 구절을 찾을 수 있어야 한다. 이 흐름을 먼저 검증한 뒤 권두 5편 전체와 검색으로 넓힌다.

[첫 실행](#start) · [수집과 복구](#fetch) · [데이터 구조](#map) · [코드 연결](#integration) · [화면 제안](#ui) · [합격 기준](#cases) · [D3 이후](#future) · [다음 요청문](#prompt)

## 1. 현재 어디까지 왔나

|구역|확인한 상태|다음 작업|
|---|---|---|
|번역프로젝트|민국기 『원본정토십요』 합본 제1책 3–14면의 서문 4편과 총목을 전사·대조하고 AI 초역과 동일 계열 AI의 재검토를 마쳤다. 고정판·교감·각주·어휘·미결을 관리한다.|학술적 수정은 생산자 쪽에서 새 판으로 발행한다. 사이트에서 원문이나 판단을 임의로 고치지 않는다.|
|공개 저장소|`biwoom/jungto-studies`에 D1·D2를 한 커밋으로 발행했다. 첫 공개판은 `FRONT-C01-p001`, 발행 당시 최신연구본은 **D2**다.|[공개 규격](https://github.com/biwoom/jungto-studies/blob/680f3a8f2e37daefb58dfdf65ae6c953fdb4a197/docs/guide.md)과 [서지·미결](https://github.com/biwoom/jungto-studies/blob/680f3a8f2e37daefb58dfdf65ae6c953fdb4a197/docs/sources.md)을 참조한다.|
|비움사이트 로컬|실제 GitHub 커밋에서 자료를 받아 해시를 확인했다. 서버용 데이터 가공과 오프라인 판독, 손상 복구 검증까지 완료했다.|현재 작업 트리의 연동 모듈과 고정 정보를 보존하고 Astro 빌드와 독서 화면을 연결한다.|
|비움사이트 공개 화면|『정토십요』 전용 문헌 소개·독서 주소·판 선택·대조·검색·자동 수집 CI는 아직 없다. 기존 페이지와 리더기는 그대로다.|5–8절에서는 현재 동작을 바탕으로 다음 작업을 제안한다. 실제 URL·컴포넌트·디자인과 배포 여부는 다음 작업에서 결정한다.|

**발행과 감수 상태는 다르다.** 권두 5편은 모두 인간 전편 감수 전이다. 실제 D3는 인광 보류, 성시 작업 중, 나머지 세 편 대기다. 서명·개인 메모·진행 중 원고는 공개 입력에서 제외했다. 별도 번역 대시보드와 웹 감수 편집은 보류 중이다. 이번 리더기는 읽기와 연구자료 이용을 위한 화면이다.

<a id="start"></a>

## 2. 첫 실행과 입력 확인

아래 명령은 `biwoom/biwoom.github.io` 저장소의 루트에서 실행한다. 프로젝트의 Node 요구 버전은 [package.json](../../package.json)을 따른다. 현재 Node 22.12 이상, Git, 의존 패키지(Ajv 8 포함)가 필요하다.

**새 작업 환경에서 먼저 확인할 파일**은 [수집기와 판독 모듈](../../ol-core/scripts/lib/translation-v1/), [발행판 잠금 파일](../../ol-core/scripts/lib/translation-v1/front.lock.json), [개발 검사기](../../ol-core/scripts/check-translation-v1.mjs)다. 이 파일들은 인계문서와 함께 저장소에 포함된다. 공개 데이터 캐시는 각 환경에서 최초 한 번 수집한다. `dist/`, `.astro/`, `node_modules/`, `ol-core/public/generated/`는 커밋하지 않는다.

~~~sh
git status --short --untracked-files=all
node --version
git --version
ls ol-core/scripts/lib/translation-v1
~~~

새 환경에서는 먼저 `npm ci`로 의존 패키지를 설치한다. 공개 데이터 캐시가 없으면 아래의 두 명령을 순서대로 실행한다. 기존 캐시가 정상이라면 `check`만으로 충분하다.

~~~sh
node ol-core/scripts/lib/translation-v1/front-release.mjs sync
node ol-core/scripts/lib/translation-v1/front-release.mjs check
~~~

### 서버에서 실제 구절 읽기

아래 예제는 네트워크나 브라우저 없이 현재 발행판을 읽는다. 로컬 셸에서 그대로 실행할 수 있다.

~~~sh
node --input-type=module <<'JS'
import assert from 'node:assert/strict'
import { loadPublished, readerDocument } from './ol-core/scripts/lib/translation-v1/front-release.mjs'
const library = loadPublished()
const unit = '02'
const key = library.catalog.units[unit].default
const doc = readerDocument(library, unit, key)
const row = doc.paragraphs.find(p => p.id === 'FRONT-02-038')
assert.equal(key, 'C01/D2/p001')
assert.equal(doc.comparison.other, 'C01/D1/p001')
assert.equal(row.notes.length, 6)
console.log(doc.metadata.title, doc.label, doc.warning)
console.log(row.address, row.original)
console.log(row.parts.map(p => p.text ?? '[' + p.noteId + ']').join(''))
console.table(row.notes.map(n => ({ id: n.id, kind: n.kind, body: n.body })))
const d1 = readerDocument(library, unit, doc.comparison.other)
const other = d1.paragraphs.find(p => p.id === row.id)
const noteOrder = p => p.parts.filter(x => x.noteId).map(x => x.noteId.slice(-3))
assert.deepEqual(noteOrder(row), ['P29', 'P30', 'P31', 'P32', 'P33', 'P34'])
assert.deepEqual(noteOrder(other), ['P29', 'P31', 'P32', 'P30', 'P33', 'P34'])
console.log(d1.label, other.parts.map(p => p.text ?? '[' + p.noteId + ']').join(''))
JS
~~~

정상이면 합본 `9.02–9.03`의 두 역문과 원서주 6건이 나온다. **D1에서 P30은 P32 다음의 ‘전칭하여’에, D2에서는 P29 다음의 ‘오로지’에 붙는다.** 주석 ID를 숫자순으로 정렬하면 D1의 참조 위치가 틀어진다. 판마다 `parts`의 순서를 따른다.

`loadPublished()`는 수집한 공개 자료 전체를 검증한다. 빌드 단위로 한 번 읽고 필요한 편과 판을 선택하는 편이 좋다.

<a id="fetch"></a>

## 3. 발행본이 사이트에 도착하는 과정

~~~text
번역프로젝트 publication/data/ + publication/releases/FRONT-C01-p001.json
    ↓ 공개 허용 파일만 선별해 한 커밋에 기록
GitHub biwoom/jungto-studies  data/ + releases/FRONT-C01-p001.json
    ↓ 사이트 front.lock.json이 지정한 커밋에서 sync
비움 .astro/translation-v1/<전체 커밋 SHA>/
    ├── data/catalog.json 및 자료 파일 152개
    └── releases/FRONT-C01-p001.json
    ↓ loadPublished() → readerDocument(library, unit, key)
서버에서 읽는 문헌·본문·주석·대조 자료     ← 현재 확인 완료
    ↓ Astro 정적 문서·검색·인용·모바일 화면   ← 다음 작업
~~~

|항목|기준값|
|---|---|
|운영 기획 / 데이터 / 규격|v0.5 / v1 / 1.0.0|
|고정 공개 커밋|`680f3a8f2e37daefb58dfdf65ae6c953fdb4a197`|
|목록 SHA-256|`f16832203d31a93a59b681a5e9e535f361a034c7e0796fb068f2aab7723055a0`|
|발행일 / 전사판 / 주기|2026-12-13 / `B-001/p001` / `C01`|
|공개 판 키|`C01/D1/p001` · `C01/D2/p001`|
|수량 구분|GitHub에 162개 경로를 반영했다. 사이트 수집기는 자료 153개와 확인서 1개만 가져온다. 안내문·인용 정보·도구·스키마 등 8개는 저장소에 있다.|

- **공개 판정**은 [front.lock.json](../../ol-core/scripts/lib/translation-v1/front.lock.json)의 커밋과 확인서·묶음·목록 해시, 확인서의 `status=approved`, 자료별 경로·크기·해시 및 구절 간 연결을 함께 검사한다. 승인한 바이트를 보존하기 위해 판별 `manifest.mode`는 `candidate`로 유지했다. 이 값만으로 공개를 허용하거나 거부하지 않는다. 실제 사이트 입력은 [front-release.mjs](../../ol-core/scripts/lib/translation-v1/front-release.mjs)의 `loadPublished()`로 한정한다.
- **자료 소유와 갱신**은 번역프로젝트가 맡는다. 공통 [스키마](../../ol-core/scripts/lib/translation-v1/bundle.schema.json)·[판독기](../../ol-core/scripts/lib/translation-v1/reader.mjs)·[시험 코드](../../ol-core/scripts/lib/translation-v1/verify.mjs)의 정본은 인접 번역프로젝트 `publication/contract/v1/`에 있다. 규격을 바꿀 때는 양쪽을 같은 버전으로 검증한다. 사이트 전용 수집기와 화면 코드는 ol-core에서 관리한다.
- **실패와 복구**에서 검사 오류가 나면 공개 빌드를 중단한다. 최신 main·미리보기·모의판을 대신 사용하지 않는다. `sync`는 이미 있는 같은 커밋의 캐시 폴더를 덮어쓰지 않는다. 손상된 경우 해당 폴더만 격리해 보존하고 `sync`와 `check`를 다시 실행한다. 향후 이전 발행판으로 돌아갈 때는 호환되는 수집기와 잠금 파일을 함께 복원한다. 최초 발행 이전에는 해당 문헌 연동을 끈다.
- **CI 연결은 남아 있다.** [현재 배포 절차](../../.github/workflows/deploy.yml)는 `ol-core/public/generated`만 생성물 캐시로 복원한다. 깨끗한 실행 환경에서 `npm ci` 이후, 역경 자료를 읽는 첫 검사·빌드 전에 고정 커밋을 수집하고 검증하는 단계를 추가한다. 정적 사이트 방문 시 GitHub나 로컬 PC에 접속할 필요가 없도록 한다.

### 원자료를 확인할 곳

번역프로젝트 루트는 사이트에서 `../biwoom-translation/한국어번역-프로젝트/정토종문헌번역및연구/`다. 직접 대조가 필요할 때만 아래 경로를 참조한다. 사이트 공개 빌드는 인접 저장소 없이 실행할 수 있게 구성한다.

|상대 경로|용도|
|---|---|
|`publication/data/catalog.json`|승인된 실제 공개 데이터의 시작점|
|`publication/releases/FRONT-C01-p001.json` · 같은 이름의 `.tsv`, `.lock.json`, `.verification.json`|발행 확인서와 내부 전송표·고정 정보·복구 기록. 사이트는 공개 확인서와 자체 잠금 파일을 대조한다.|
|`publication/FRONT-C01-발행검증.md` · `translation/tools/verify_front_published.py`|공개 전후 경로·바이트와 복구 시험. 재검증은 번역프로젝트 루트에서 `python3 -B translation/tools/verify_front_published.py`로 실행한다.|
|`publication/staging/v05/` · `publication/development/v05/` · `publication/editions/`|각각 내부 검토판, 모의 개발판, 구형 TEST01 조판 시험이다. 공개 입력에서 제외한다.|

<a id="map"></a>

## 4. 데이터 구조와 화면 연결

[공개 목록](https://github.com/biwoom/jungto-studies/blob/680f3a8f2e37daefb58dfdf65ae6c953fdb4a197/data/catalog.json)에서 `units['02'].versions['C01/D2/p001']`을 따라가면 `FRONT/02/cycles/C01/D2/p001`이다. 경로는 `data/` 기준이다. 편 번호는 두 자리 문자열로 유지한다. 자료 위치나 최신연구본을 파일 이름으로 추측하지 않는다.

~~~text
data/
├── catalog.json
├── schema/v1/fields.json
├── glossary/G001/glossary.json
└── FRONT/02/
    ├── metadata/M001/metadata.json
    ├── source/B-001/p001/segments.jsonl
    └── cycles/C01/{D1,D2}/p001/
        ├── manifest.json · README.md · checks.json
        ├── translation.jsonl · notes.jsonl · alignments.jsonl
        ├── variants.jsonl · changes.jsonl
        ├── tokens.jsonl · senses.jsonl · uses.jsonl
        └── reviews.jsonl · decisions.jsonl · runs.jsonl
~~~

|화면에서 필요한 정보|가져오는 곳|주의할 점|
|---|---|---|
|저자·표제·저본·약어·공개판|`doc.metadata`, `doc.label`, `doc.warning`, `library.get(unit,key).manifest`|`doc.citation`은 판의 상대 경로다. 영구 주소로 쓸 때 저장소·커밋·구절 ID를 결합한다.|
|문헌 목차와 본문 목차|`library.units`, `doc.toc`|편별 목차와 구절별 소제목을 구분한다. 05 총목은 번역한 한 편의 작품이다.|
|원문·면열·소자|`doc.source`와 `parent, offset, anchor`|전체 전사에는 원서주가 포함된다. 편집 소제목인 `title`을 원서의 표제로 오인하지 않는다.|
|한국어 독서|`doc.paragraphs[]`의 `id, role, original, address, parts, notes`|`parts` 순서로 텍스트와 참조를 표시한다. `doc.notes`는 없다. 전체 주석은 `library.get(unit,key).notes`로 얻는다.|
|한문·역문과 두 판의 대응|`alignments`, `doc.comparison.sideBySide`|`left`가 선택한 판, `right`가 비교판이며 두 쪽 모두 배열이다. 동일 ID 또는 명시된 대응표를 따른다. `doc.comparison.notes`는 상대 판의 주석이다.|
|편집 판단|`doc.comparison.changes`|어느 판에서 열어도 D1→D2 방향이다. 203행 중 189행의 역문이 달라졌다. 유지 판단도 남긴다. 변경 수는 오류 수가 아니다.|
|판본 대조|`doc.variants`|`witness`와 `cells`를 함께 해석한다. 인광은 3열, 일반 글자 대조는 5열, 소자 대조는 B 면열·풀이 대상·B 소자·A 결과·C 결과다. A 총목은 4열이며 각 요 첫 구절에 연결된다.|
|용어·단어 분석|`doc.glossary, tokens, senses, uses, usesVersion`|용어집은 편별로 걸러진다. 자동 사전 일치와 전문가 어의 확정을 구별한다. `uses`는 C01/D2에만 위치를 표시한다.|
|검사와 감수 정보|`doc.checks`, 판별 `manifest`, 원자료의 `reviews, decisions, runs`|공개 D1·D2의 세 파일은 비어 있다. 미생성·해당 없음·미확인을 구분하며 ‘감수 완료’로 해석하지 않는다.|

### 세 가지 좌표를 섞지 않기

1. **한문 소자**의 `offset`은 이 전사판에서 해당 편의 소자를 뺀 원문을 앞부터 센 누적 위치다. 표제·본문·서명·권점을 포함하고 구절 사이에 임의의 줄바꿈을 넣지 않는다. `parent`가 가리키는 구절의 누적 시작점을 빼면 구절 안의 위치가 된다. 예를 들어 성시 `P02`는 `494 − 480 = 14`다. `anchor`는 풀이 대상이며 실제 삽입 위치와 다를 수 있다.
2. **역문 각주**는 `note.segment`가 설명 대상이고 `points[].segment`가 참조가 붙는 한국어 구절이다. 범위는 원래 문자열의 유니코드 코드포인트 기준 `[start, end)`다. `start=null`이면 시작 범위를 추정하지 않는다. 같은 `end`에서는 `order`를 지킨다. `parts`에 이미 분리된 참조를 우선 사용하고 역문에 각주 번호를 직접 삽입한 뒤 다시 분절하지 않는다.
3. **어휘**의 `tokens[].span`은 해당 원문 구절 기준이고 `physical`은 영인 전사 열의 위치다. `uses[].ko_spans`는 D2 국역 기준이다. 본문을 정규화하거나 공백·권점을 지우기 전에 적용한다. JS에서 좌표를 직접 다룰 때는 `Array.from(text)`로 센다.

<a id="integration"></a>

## 5. 기존 사이트에서 연결할 곳

|작업 대상|먼저 볼 코드|구현할 때 확인할 점|
|---|---|---|
|문헌 등록과 목록|[라이브러리](../../ol-core/src/lib/library.ts) · [문헌 목록](../../ol-core/src/components/common/LibraryIndex.astro) · [문헌 소개](../../ol-core/src/components/common/TextLibrary.astro)|`getLibrary('text')`는 현재 공개 컬렉션의 항목을 모은다. 정토부에는 분류용 `index.md`만 있다. 문헌용 소개 문서만 추가해도 외부 데이터의 5편이 등록되지는 않는다.|
|주소와 목차|[정적 경로](../../ol-core/src/pages/text/%5B...path%5D.astro) · [자료 구분](../../ol-core/src/lib/text-materials.ts) · [정토부 분류 경로](../../ol-core/src/pages/text/category/%5Bcategory%5D.astro)|`getStaticPaths()`가 기존 문헌·자료 주소를 만든다. 문헌 1종, 자료 5편으로 등록하고 번역판은 편 내부에서 바꾼다. 기존 레지스트리 ID와 주소를 보존한다.|
|기존 문서 리더|[TextReader](../../ol-core/src/components/common/TextReader.astro) · [ReaderBody](../../ol-core/src/components/common/ReaderBody.astro) · [도구막대](../../ol-core/src/components/common/ReaderToolbar.astro)|기존 경로는 Markdown 등을 렌더링한 후 마지막 각주 영역을 분리한다. 역경 JSON은 구조화된 본문을 직접 출력하는 분기를 두고 공통 외곽과 도구를 재사용한다.|
|각주·원문·탐색|[reader-tools](../../ol-core/src/lib/client/reader-tools.ts) · [reader-original](../../ol-core/src/lib/client/reader-original.ts) · [document-reader](../../ol-core/src/lib/client/document-reader.ts) · [각주 변환](../../ol-core/scripts/rehype-reader-footnotes.mjs)|참조와 복귀, 현재 목차 강조, 원문 토글, 키보드 이동이 사용하는 마크업과 초기화 시점을 확인한다.|
|반응형 독서 공간|[text-workspace](../../ol-core/src/lib/client/text-workspace.ts) · [패널 크기](../../ol-core/src/lib/client/reader-panel-resize.ts) · [경론 스타일](../../ol-core/src/styles/pages/text-academic.css) · [본문 서체](../../ol-core/src/styles/components/reader-typography.css)|넓은 화면과 작은 화면에서 같은 목차·각주 노드를 옮겨 쓴다. 집중 모드, 패널 폭 저장, 글자 크기, 인쇄 후 복귀를 유지한다.|
|검색과 빌드|[검색 목록](../../ol-core/src/pages/search/catalog.json.ts) · [한문 추출](../../ol-core/scripts/build-search-originals.mjs) · [사이트 명령](../../package.json)|TEXT 문서 목록과 생성된 HTML 양쪽을 본다. 기존 한문 수집기는 첫 `data-search-originals-body`를 찾고 `hidden` 또는 `data-pagefind-ignore`인 내용을 건너뛴다.|

### 권장 구현 순서

**① 서버에서 5편의 목록과 주소를 만든다.** 정토부에 『정토십요』 한 작품을 연결하고 권두 자료 01–05에 고정된 문서 ID와 URL을 부여한다. 공개 목록, 목차, 정토부 분류, 최근 문헌, 검색, 이전·다음이 같은 자료 목록을 읽도록 한다. 기존 Markdown 경로에 역문이나 JSON을 수작업으로 복사하지 않는다. `content/text/003.정토부/001.정토십요/index.md`는 서지와 소개를 직접 관리할 때의 제안 경로다. `translationProject` 필드나 이 폴더는 현재 구현되어 있지 않다. 등록 방식을 결정하기 전에 문헌 주소 충돌과 중복 집계를 점검한다. 현재 경론은 문헌 전체 60편 또는 한 자료 구분 30편을 초과하면 구분별 30편 단위의 정적 목록을 사용한다. 권두 5편은 짧은 문헌 경로로 확인한다.

**② 성시 02의 기본 독서 화면을 만든다.** 빌드 시 서버에서 자료를 선택해 한국어와 한문을 구절 ID로 짝짓는다. `TextReader`와 공통 도구를 활용하고 구조화된 텍스트는 일반 텍스트로 이스케이프한다. Markdown 재변환이나 원시 HTML 주입을 피한다. 사이트 서버 모듈에는 Node 파일 시스템·Git·`import.meta.url` 기반 경로가 있다. Astro 개발·정적 빌드 양쪽에서 스키마와 잠금 파일을 찾는지 확인한다. 필요하면 빌드 전 단계에서 검증된 편별 중간 자료를 비공개 생성 경로에 만든다.

**③ 주석과 대조를 연결한다.** `main`은 본문, `inline`은 표제·서명 곁의 소자, `note`는 원서주다. 원서주 한국어는 주석에서 한 번만 표시한다. 한문 단독 보기에서도 해당 원서주 한문을 찾을 수 있어야 한다. 찬자 미상은 ‘원서주’로 두며 반존의 평점자 표기만으로 모든 주의 저자를 확정하지 않는다. D1에 D2의 역주·교감주를 섞지 않는다.

- 기존 원문 토글은 `.ol-story-chapter > .ol-prose [data-reader-original]`을 찾는다. 도구막대의 `hasOriginal`과 목차 유무를 구조화 데이터로 판단한다. 새 보기 선택기와 기존 토글이 서로 다른 상태를 표시하지 않게 한다.
- 각주를 여는 `a[data-footnote-ref]`, `#ol-reader-footnotes`, `.footnotes > ol > li[id][data-footnote-return]`의 연결을 유지한다. 판·주석 ID·참조 순번을 조합해 화면 ID를 만들고 마지막으로 누른 참조에 복귀시킨다. 한 문서 안에 공용 대화상자 ID를 두 번 만들지 않는다.
- 대조는 같은 단위에서 구절별로 맞춘다. `sideBySide`에는 원서주 행도 있으므로 전체를 본문으로 순회하면 주석이 중복된다. 판별 주석을 각 판에 연결하고, D2의 `changes.before/after/reason`과 실제 판 순서를 구분한다. 나중에 구절 분할·병합이 생기면 명시적 대응표와 무대응 사유를 사용한다.

**④ 연구자료와 인용을 연결한다.** 구절 선택 시 저본 면열·대조본·용어·원문 분석·편집 사유를 확인하고 필요한 자료를 내려받게 한다. 기본 보기에는 현 단계, 저자·편찬 역할, 발행일, 인용 방법과 미결 안내를 노출한다. 비움 자체 제작분 CC0와 [외부 자료별 조건](https://github.com/biwoom/jungto-studies/blob/680f3a8f2e37daefb58dfdf65ae6c953fdb4a197/RIGHTS.md)을 구분한다. 영인은 `metadata.source.catalog`의 출처로 연결한다. 기존 소장처 주소가 특정 면까지 열리는지 확인하기 전에는 임의로 면 링크를 합성하지 않는다.

> 인용 예시 — 비움, 인광 〈정토십요원문발간서〉, FRONT-01-010, 민국기 합본 4.03–4.04, B-001/p001, C01/D2/p001, 2026-12-13, [공개 커밋의 역문](https://github.com/biwoom/jungto-studies/blob/680f3a8f2e37daefb58dfdf65ae6c953fdb4a197/data/FRONT/01/cycles/C01/D2/p001/translation.jsonl).

**⑤ 검색·인쇄·성능을 검증한다.** 문헌 제목과 한문 원문, 당시 최신연구본 D2의 검색 결과가 올바른 구절로 이동하는지 확인한다. 한문 블록에 고유 ID를 주고 원문과 번역을 하나의 검색 영역 안에서 구분한다. D1·D2·비교 패널의 동일 내용이 중복 색인되지 않도록 한다. 페이지에 전체 묶음이나 모든 토큰을 직렬화하지 않는다. 필요한 연구자료만 편별로 불러오고 GitHub의 전체 자료와 연결한다. 원문·각주가 인쇄에서 빠지거나 두 번 인쇄되지 않는지 확인한다.

<a id="ui"></a>

## 6. 독서 화면 설계 제안

|독자의 목적|처음 보일 요소|조작 후 기대 동작|
|---|---|---|
|한 편 읽기|작품·편명, 저자, D2 동일 계열 AI 재검토본, 발행일과 인간 전편 감수 전 안내|한문을 기본 표시하고 한국어만·한문만·한문과 한국어 중 선택한다. 같은 구절을 유지한다.|
|두 번역 비교|현재 판과 비교 대상 D1 또는 D2, 변경 사유 열기|넓은 본문에서는 구절별 두 열, 좁으면 같은 구절 아래 두 판을 차례로 둔다. 바뀐 부분만 보기와 전체 보기를 제공한다.|
|주석 확인|본문 위첨자, 주석 종류와 번호|원서주에는 원문과 국역을 함께 보여 준다. 참조한 판과 구절로 돌아온다.|
|연구와 인용|면열, 구절 링크·인용 복사, 자료 보기|판본 이문, 용어 근거·미확정 상태, D1→D2 판단을 단계적으로 열고 닫는다. 선택 상태를 공유 주소에 보존한다.|

- **넓은 화면**에서는 기존 경론의 좌측 문헌 목차·중앙 독서·우측 본문 목차/각주를 유지한다. 현재 1360px 이상에서 양쪽 패널을 열 수 있다. 우측 폭은 기본 300px, 조절 범위 240–520px, 본문 최소 480px, 일반 산문 폭 상한 780px이다. 대조할 공간이 부족하면 패널을 접거나 상하 대조를 쓴다.
- **작은 화면**에서는 1360px 미만의 기존 대화상자 전환, 980px 이하의 원문 버튼 레이블과 접근성 이름을 보존한다. 판 선택을 도구막대에 모으고, 연구자료는 사용자가 요청할 때 연다. 가로 스크롤을 강요하지 않는다.
- **가독성**은 기존 경론의 청회색 강조와 금색 각주, 글자 크기 조절, 집중 모드를 출발점으로 삼는다. 원문과 역문에 각각 언어 속성을 지정하고 행간과 문단 여백으로 구별한다. 변경·미결 표시는 색과 텍스트를 함께 쓴다. 키보드와 스크린리더로 참조·복귀·판 전환이 가능해야 한다.
- **공유와 재방문**에서는 구절 ID, 판 키, 보기 모드를 복원한다. 예시 `?edition=C01%2FD2%2Fp001&view=parallel#FRONT-02-038`은 제안이다. 기본 URL이 나중에 R1을 열더라도 명시적인 D2 인용 링크는 계속 D2를 열어야 한다. 주소에서 받은 판은 항상 승인 목록에서 찾는다.

<a id="cases"></a>

## 7. 합격 기준과 시험 구절

|편|전사 / 독서 항목|주석 D1 / D2|확인할 사례|
|---|---:|---:|---|
|01 인광 발간서|16 / 16|0 / 3|`FRONT-01-010`의 偏界를 원문에 유지한다. 용어·대조 자료에 미결을 남기고 모의 D3의 교감주가 D2에 나타나지 않게 한다.|
|02 성시 중각서|104 / 60|44 / 54|`FRONT-02-038`에서 두 판의 P30 위치가 2절 예제와 일치하고 각 참조로 복귀하는지 확인한다. P01 평점자와 P46 연호는 제자리에 둔다. `toc`에는 main 58개가 들어간다.|
|03 항주 중각서|21 / 21|0 / 5|`FRONT-03-008`의 洪名과 앞 서문의 弘名 이문을 확인한다. D1에는 D2 주석이 붙지 않는다.|
|04 양주 중각서|17 / 16|1 / 6|`FRONT-04-003` D2의 ‘이 책’ 뒤 `end=3`에 P01, N001 순서로 두 참조가 놓인다. N001의 설명 대상은 P01이다. D1은 P01만 표시한다.|
|05 총목|45 / 45|0 / 5|`FRONT-05-024`의 제7요 W010은 A 권8, `FRONT-05-029`의 제8요 W009는 A 권7이다. 인쇄 장수와 PDF 면수, 원서 배열과 사이트 탐색 순서를 구별한다.|
|합계|203 / 158|45 / 73|원서주 45건, 역주 25건, 교감주 3건. D1·D2 공유 자료는 한 번씩 집계한다.|

**데이터 검사 기준**은 5편·10판, 용어 용례 45건, 판본 대조 148행, 단어 3,073출현이다. `changed=189`는 번역 문자열 비교다. 선별 어의 49건은 전문가 확인 대기 48건과 미결 1건이다. 인광 010의 欲·流通은 역어 위치가 미확인이다. 자동으로 번역 누락이라고 표시하지 않는다.

**개편 후 실행할 검사**는 변경 범위에 맞춰 고른다. 다음은 정적 경로·검색까지 연결한 경우의 순서다. 이번 인계에서는 화면을 구현하거나 배포하지 않았다.

~~~sh
node ol-core/scripts/lib/translation-v1/front-release.mjs check
npm run check:content:fixtures
npm run typecheck
npm run build
npm run check:built
~~~

- 5편을 한 번씩만 집계하고 기존 TEXT·STORY 링크, 목차·각주 왕복, 원문 표시, 확대·집중·인쇄, 검색 기능을 보존한다. 레지스트리 변경이 필요하다면 기존 ID·날짜·주소 보존을 확인하고 저장소의 `check:registry` 절차를 따른다.
- 생성 결과에서 중복 ID, 깨진 앵커와 링크, 개발 자료·임시 경로·로컬 메모의 유입을 검사한다. 자료 수집 실패 시 빌드가 잘못된 연구본을 내보내지 않는지 시험한다.
- 사이트 지침상 사용자가 명시적으로 요청한 경우에만 브라우저를 이용한 UI 검사를 진행한다. 그때 1360px 경계와 작은 화면에서 판 전환 시 독서 위치·초점 복귀, 패널 조절, 긴 원서주, 붙어 있는 참조 두 개를 확인한다. 배포는 별도의 지시에 따른다.

<a id="future"></a>

## 8. D3 이후를 설계할 때

`D0 원자료 → D1 AI 초역 → D2 동일 계열 AI 재검토본 → D3 인간 1차 전편 감수 → D4 AI 협업감수 → D5 인간 2차 전편 감수 → R1 역경완료-1차본` 순이다. **최초 인계 자료에는 D1·D2만 들어 있다.**

- 신규 편과 개정 주기에서는 D3 인간 1차 전편 감수와 공개 승인을 마친 뒤 D1·D2·D3를 함께 공개한다. 최초 인계 자료는 기존 명세와 고정 주소를 보존한다. 일반 주소는 편별 최신연구본을 연다. 다른 판은 연구본으로 표시한다. R1·R2는 역경 차수, p001·p002는 같은 판의 공개 정정 번호다. 연도판은 연구책임자가 지정한 특별 발행일의 구성표가 있을 때만 제공한다.
- D4는 검토 항목, 제안, 근거, 전면수용·부분수용·불수용·판단보류와 이유를 연결한다. R에서 과거 판단을 열 때는 해당 주기의 D4를 읽는다. 사람의 서명·메모와 비공개 검토 원문은 공개하지 않는다. MQM은 보류 중이다.
- `front-release.mjs`에는 첫 발행 ID, 발행일, 편 번호, 판 키, 파일 수와 집계 검사가 고정되어 있다. 다음 발행 시 기존 검증을 유지하면서 새 발행 규격과 판 선택·대조 로직 및 이전 커밋 재현을 확인한다.
- D3–R1 화면 실험은 [로컬 개발용 30판](translation-v1.md#개발용-모의-자료-시작하기)을 쓴다. 전체가 `simulation`인 별도 입력이다. `preview`는 비공개 검토용이다. 개발용 명령과 데이터는 실제 사이트의 정적 출력·목록·인덱스·배포에 포함하지 않는다.

<a id="prompt"></a>

## 9. 다음 작업을 시작할 때 사용할 요청문

> 이 인계문서와 사이트의 AGENTS.md를 읽고 실제 고정 커밋의 check 결과를 확인한다. 『정토십요』를 기존 불교경론 목록과 리더기에 연결할 방법을 정하고, 성시 중각서 02를 첫 사례로 원문·D2·각주·D1 대조가 이어지는 화면을 설계한다. 양주 04의 동일 위치 복수 각주와 인광 01의 미결을 검증한다. 같은 구조로 권두 5편을 연결하고 모바일·접근성·인용·검색을 점검한다. 기존 경론·문학 리더와 작업 중인 변경을 보존한다. 배포 전 검증 결과와 남은 결정을 보고한다.

## 수정 변경사항

### 2026-12-15 — 현행 표기와 최초 인계 범위

권두 최초 발행의 시점과 적용 범위를 밝히고 연구본 명칭과 후속 발행 요건을 갱신했다.

- 2026-12-13　v1.0. 권두 5편 최초 공개 데이터의 수집·검증 상태, 기존 리더기 연결 지점, 첫 구현 범위와 후속 판 설계 조건을 정리했다.
