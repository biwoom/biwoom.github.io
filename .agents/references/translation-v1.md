# 비움 역경 데이터 규격과 개발 검사

[현행 단계와 판본명](translation-terms.md) · D2는 **AI 초역 재검토**, D3는 **AI 교차감수와 토론**이다. 주모델과 부모델은 역할로 구분한다. 역문과 주석의 최종 판정은 인간 감수자가 맡는다.

기술 안내 v1.16 · 공통 발행 4.0.0 · 총서 3.1.0 · 공개 규격 1.0.0, 1.5.0 및 2.0.0 · 개발 시안 1.1.0, 1.2.0-rc.1, 1.3.0-rc.1 · 2026-12-17 · BIWOOM Astro / ol-core · [운영 사이트](https://biwoom.github.io/)

새 프로젝트 연결과 공개판 갱신은 [비움 역경프로젝트 공통 연동 매뉴얼](biwoom-translation-integration-manual.md)을 먼저 읽고 진행한다. 이 문서에는 최초 권두 발행판을 재현하는 명령과 개발용 검사 방법을 정리했다.

## 공통 발행 4.0.0과 공통 공개 파일 2

### 이전판 목록 검증

`biwoom.previous-editions/1`은 승인된 기존 판의 색인이다. [공통 모듈](../../ol-core/scripts/lib/translation-v1/previous-editions.mjs)의 바이트를 엔진 `publication_v4/previous-editions.mjs`와 일치시킨다. 저장소, 문헌 코드와 소개 ID, 발행 ID, 확인서 및 승계 잠금 지문을 검사한다. 판별로 편 ID, 전체 판 키, 공개일, 원본 지문과 선택적인 읽기용 문서의 고정 출전을 검증한다. 승인된 입력으로 재구성한 바이트와 파일이 일치해야 한다. 임의 URL이나 본문을 목록에 넣지 않는다.

목록 원본은 `.astro/translation-v1/previous-editions/<저장소>/<문헌코드>/<커밋>/index.json`에 둔다. 기존 공통 파일 1·2와 4.0.0 묶음의 지문은 건드리지 않는다. 목록의 고정 주소는 `/text/library/<문헌토큰>/editions/#ed-<문서토큰>-C01-D2-p001` 형식이다. `readerEditionKeys`의 결과만 리더와 대조에 사용한다. 기존 보관함 인용 색인은 모든 등록판에 대해 유지한다. [최초 등록과 복구](biwoom-translation-integration-manual.md#이전판-목록과-고정-주소)를 따른다.


인간책임자가 문헌·편과 단계를 지정한 공개 지시가 곧 승인이다. 현재와 향후 모든 문헌의 편마다 단계별 최신판만 문헌 목록·판 선택·대조에 표시한다. 같은 단계에서는 주기와 공개 번호를 숫자로 비교하고 R은 가장 최근 마감 차수를 따른다. 주기·단계·공개 번호를 생략하지 않는다. 공개판을 만들 때 문헌별 이전판 목록도 생성한다. 판 선택에는 비움의 단계별 최신판 링크만 둔다. 이전판 고정 주소와 구절·각주 링크는 상단 ‘이전판 목록’의 해당 판으로 이동한다. 이전판 본문과 각주는 GitHub 고정 커밋에서 제공하며 리더 본문은 생성하지 않는다. 추가 결재 없이 해당 판을 만들어 공개 저장소에 저장하고 비움사이트에 연결한다. 역경·준비·시험 지시만으로는 공개하지 않는다. D0은 원문 표시·재배포가 허용된 전사판이다. D1·D2·D3는 연구본, D4·D5·R은 검수본이다. D3는 교차감수와 토론을 마친 D2 문안이다. D4·D5 기명 확정과 R 편집 마감을 유지하고 D4에는 ‘한국어 윤문 전’을 표시한다. `edition.tags`의 단계 태그와 `checks.basis`, `humanFinal`을 일치시킨다. D0은 모델 0건, D1은 초역 1건, 나머지는 초역·선독 2건을 확인한다. 기존 이관 자료의 모델 근거는 `transfer`로 구별한다.

[스키마](../../ol-core/scripts/lib/translation-v1/v4/publication.schema.json) SHA-256은 `951a6a236e9498149dde3a26b8c0606b24f7cadffc0bcacd96f7434c1216bc52`이다. 엔진의 `publication_v4`와 사이트 [검증기](../../ol-core/scripts/lib/translation-v1/v4/contract.mjs) 사본을 동시에 검토한다. 4.0.0은 Git 입력 계약, 2는 다운로드 경로, research-0.11.0은 감수 규칙이다.

- [수신기](../../ol-core/scripts/lib/translation-v1/v4/store.mjs)가 Git 트리에서 등록한 문헌과 루트 목록만 읽는다. 일반 파일, 경로, 중복 키, 지문·바이트, 승인 확인서 사슬, 판별 모델과 권리, 각주 및 구절 대응을 검증한다. 원본은 `.astro/translation-v1/v4/소유자/저장소/문헌/커밋/`에 둔다. 모의 원본은 임시 사본의 `simulation`에만 둔다. GitHub API나 원격 원문을 독자 브라우저에서 호출하지 않는다.
- [판독기](../../ol-core/scripts/lib/translation-v1/v4/reader.mjs)가 문자열 편 키와 표시 순서를 분리한다. 판별 공개 파일은 `/translation/standard/v2/<id>/catalog.json`과 `editions/<unit>/<cycle>/<stage>/<print>/`에 둔다. 구판의 `/translation/standard/<id>/`와 일반·고정 주소를 유지한다. 공개 허용 원문은 검증한 대응에서만 읽는다. 언어별 원문 검색 파일 `/search/originals-<lang>.json`은 검색어의 문자 범위가 일치할 때만 읽는다. 기존 한문 파일은 그대로 쓴다.
- [리더 캐시](../../ol-core/scripts/lib/reader-cache.mjs)는 규격·리더 코드와 서체·스타일, 편별 판 목록과 최초 검증 커밋, 권리·저본·표시 순서, 실제 탐색 링크에 의존한다. 원본 검증과 공통 검색·배포 검사는 반복 빌드에서도 수행한다. 시뮬레이션에는 운영 캐시나 운영 작업실을 연결하지 않는다.

### 중앙·Git·사이트 대조

같은 개발 환경에서 세 곳을 함께 점검할 때는 사이트에서 `npm run archive -- ensure`, `npm run translation -- ensure`, `npm run check:registry`, `npm run build`, `npm run check:built`를 마친 뒤 엔진 루트에서 `python3 -B check_publications.py`를 실행한다. 이 명령은 오프라인에서 동작한다. GitHub의 현재 브랜치와 일치하는지 확인하려면 원격 커밋을 별도로 대조한다. 사이트 빌드와 공개 CI는 비공개 엔진에 의존하지 않는다.

- 중앙은 준비와 실제 D3 개시를 구분하고 발행자가 설치판·지시·마감 원고와 승인을 확인한다. 발행 도구가 `publication/` 전체를 검사하는 동안 사이트는 등록한 문헌과 루트 목록만 읽는다.
- 발행 명세의 `required`는 `blocks`, `notes`와 실제 첨부된 선택 파일의 기능을 빠짐없이 한 번씩 기록한다. 편 키, 문헌 소개 ID, 확인서의 추가 순서와 원문 대응을 검증한다. 사이트는 중복 JSON 키를 거부한다. 운영 수신은 `biwoom/`, 임시 Git 시험은 `example/`로 분리한다.
- 4.0.0이 등록되면 `origins`의 커밋에 해당 판의 명세·파일·확인서가 있는지 대조한다. 구판의 1.0.0·3.1.0 공통 파일 1과 4.0.0 파일 2는 서로 다른 주소를 사용한다. 검사 범위와 판별 결과는 [대조 기록](publication-alignment.md)에 남긴다.

### 모의 전환 재현

사이트 루트에서 기존 원본을 `npm run archive -- ensure`와 `npm run translation -- ensure`로 확보한다. 아래는 엔진과 사이트가 같은 상위 경로에 있는 개발 환경용이다. 모의 시험은 GitHub에 접근하지 않는다. `BIWOOM_V4_FIXTURES`는 임시 디렉터리에 만든 비 Git 사본에서만 설정한다.

~~~sh
SITE="$PWD"
ENGINE="$(cd ../biwoom-translation/biwoom-translation-engine && pwd)"
cmp "$ENGINE/publication_v4/contract.mjs" ol-core/scripts/lib/translation-v1/v4/contract.mjs
cmp "$ENGINE/publication_v4/publication.schema.json" ol-core/scripts/lib/translation-v1/v4/publication.schema.json
npm run translation:test
node ol-core/scripts/check-publication-v4.mjs --scale
cd "$ENGINE"
python3 -B -m unittest tests.test_publication_v4
TRIAL="$(python3 -B -m publication_v4.sandbox "$SITE")"
python3 -B -m publication_v4.rehearse "$TRIAL"
python3 -B -m publication_v4.sandbox "$TRIAL" --recover
(
  cd "$TRIAL" || exit 1
  export BIWOOM_V4_FIXTURES="$TRIAL/.astro/fixture-git"
  npm run build:full && cp -R dist .astro/cold
  npm run build && cp -R dist .astro/warm
  node "$SITE/ol-core/scripts/check-publication-transition.mjs" .astro/cold .astro/warm same
  (cd "$ENGINE" && python3 -B -m publication_v4.rehearse "$TRIAL" correct)
  npm run build && cp -R dist .astro/changed
  node "$SITE/ol-core/scripts/check-publication-transition.mjs" .astro/warm .astro/changed correct
  npm run build:full && npm run check:built
  node "$SITE/ol-core/scripts/check-publication-transition.mjs" .astro/changed dist same
  node "$SITE/ol-core/scripts/check-publication-trial.mjs" dist
  node "$ENGINE/publication_v4/site-audit.mjs" --trial
)
~~~

새 경론과 기존 저술 모음 편입까지 확인하려면 위 대조를 마친 뒤 엔진에서 `python3 -B -m publication_v4.rehearse "$TRIAL" extend`를 실행한다. 같은 임시 사본에서 모의 환경 변수를 설정하고 전체 빌드·생성본 검사와 `node "$SITE/ol-core/scripts/check-publication-trial.mjs" dist`, `node "$ENGINE/publication_v4/site-audit.mjs" --trial`을 반복한다. 마지막 명령은 고정 커밋과 각 판의 최초 출전에서 파일과 확인서를 읽어 비교한다.

별도의 운영 빌드와 모의 전환 사이에는 `node ol-core/scripts/check-publication-transition.mjs dist "$TRIAL/.astro/cold" preserve`로 기존 본문·태그·각주와 표준 파일을 대조한다. `--scale`은 합성 파일 검증과 리더 데이터 구성만 측정한다. [검증 기록](publication-v4-verification.md)에서 실측 범위를 확인한다.

## 기존 번역과 증분 빌드

[보존본 규격과 절차](biwoom-translation-integration-manual.md#기존-번역-보존본)는 `biwoom.translation-archive/1`을 사용한다. `.astro/translation-archive/<commit>`에서 잠긴 일반 파일만 읽는다. 이 보존본은 공통 발행 파일 생성기의 입력에서 제외한다.

- [본문 변환](../../ol-core/src/lib/content-loaders.ts)은 사이트와 같은 Markdown 처리기와 스키마를 쓴다. 원고, 문헌과 분류, 공개 여부, 링크 목적지와 처리 규칙이 같을 때만 변환 본문·메타데이터를 재사용한다.
- [리더 캐시](../../ol-core/scripts/lib/reader-cache.mjs)는 현재 생성할 경로가 정해진 다음에 검사한다. HTML은 현재 목차·이전과 다음·공통 파일·화면 설정·판별 입력에 종속된다. 신역의 공개 커밋이나 근거가 바뀌면 출처와 판 링크가 바뀌는 해당 프로젝트를 갱신한다. 공통 공개 JSON은 계속 검증된 원본에서 생성한다.
- [한문 색인](../../ol-core/scripts/build-search-originals.mjs)은 HTML이 같은 문서의 추출 결과만 재사용한다. 현재 공개 목록으로 합쳐 쓰고 Pagefind와 호환 경로, 링크·검색·발행 검증은 전체를 대상으로 한다. 결과는 `.astro/incremental`에 둔다. 손상된 파생 결과는 다시 만든다.
- [이관·캐시 회귀](../../ol-core/scripts/check-archive-fixtures.mjs)는 `npm run check:content:fixtures`에서 실행한다. `npm run build:full`과 반복 빌드의 `[incremental]` 집계, 페이지·색인·사이트맵을 대조한다. GitHub Actions에서 원격 입력과 파생 결과의 캐시는 분리한다.

## 공통 공개 파일 1

[생성기](../../ol-core/scripts/lib/translation-v1/standard.mjs)는 기존 형식의 승인 자료를 읽어 `/translation/standard/<등록 ID>/<편>/<주기>/<단계>/<판 번호>/`에 `edition.json`, `checks.json`, `manifest.json`을 만들고 등록 ID 아래에 `catalog.json`을 둔다. 권두의 소자와 주석 부착점을 포함한다. 주석의 시작과 끝은 유니코드 코드 포인트 기준이다. 삼론현의의 CBETA 저본은 위치와 서지로 안내한다. 인용 주소와 원 발행 파일은 보존한다.

- 정토십요 권두 10판은 당시 판 명세와 사후 확인 기록을 대조한다. D1 판의 이력은 D1뿐이고 D2의 공통 이력 파일에는 선행 D1과 D2를 구분해 담는다.
- 총서 첫 시범판은 [공개용 발췌](../../ol-core/scripts/lib/translation-v1/sl13-review.lock.json)의 지문과 원고 지문을 함께 대조한다. 이후 총서 D4·R은 각 `edition.json` 옆에 같은 규격의 `checks.json`이 필요하다. 해당 지문은 사이트 패키지 잠금과 고정판 변경 검사에 포함된다.
- 정토십요 1.5.0은 `checks.json`의 공개 모델 목록을 쓴다. D1·D2는 각 1건이 필요하다. D3 이후 공개 근거가 있는 역할을 해당 단계에 표시한다. 제1요 06~14의 내부 편명과 부문을 함께 검사한다.
- 발행 여부는 선택한 판과 같은 주기의 실제 발행 목록에서 읽는다. 모델 역할은 선택한 판의 근거에만 연결한다. 감수이력과 하단 카드, 단계별 발행 링크, 판별 파일 경로와 실제 바이트는 `npm run check:built`로 검사한다.

## 3.1.0 한문 문헌 총서

[문헌별 판독기](../../ol-core/scripts/lib/translation-v1/collection.mjs)가 저장소와 커밋, 문헌 코드와 사이트 소개 ID를 대조한다. 총서 목록과 문헌별 목록, 발행 확인서, 판 경로와 지문을 고정한다. 한 커밋은 동기화 묶음마다 한 번만 받고 지정한 문헌의 일반 파일을 하나씩 읽는다. 파일별 상한은 16 MiB다. 한 판의 경로는 `works/SL13/data/001/C01/D2/p001/edition.json` 형식이다.

승인된 역문과 주석을 표시하고 원전은 저본 좌표와 CBETA 링크로 제시한다. 실제 D2 시범판은 지정된 저장소·문헌·편·판·지문이 일치해야 한다. 그 밖의 D2와 모든 D1·D3·D5를 거부한다. [총서 검사](../../ol-core/scripts/check-collection.mjs)에서는 복수 문헌, 미승인 단계, 기존 판 변경과 누락, 시범판 각주를 확인한다. 모의 규격 3.0.0을 운영에 사용하지 않는다.

## 정토십요 v0.10과 공개 규격 1.5.0

이 절의 1.5.0은 구판 호환 검사와 제1요 모의 시험에 적용한다. 현재 실제 등록된 권두의 발행 규격은 1.0.0이다.

현재 권두 5편의 최초 10판은 규격 1.0.0으로 고정한 예외 공개 시범본이다. 저장소와 최초 판 명세 해시까지 일치해야 해당 표시가 붙는다. 당시 규칙 0.10의 D4·R 제한은 구판 판독에만 쓴다. 신규 공개판은 공통 발행 4.0.0을 따른다.

- 승인 확인서의 계약으로 [판독기](../../ol-core/scripts/lib/translation-v1/v1.5/reader.mjs)를 선택한다. [스키마](../../ol-core/scripts/lib/translation-v1/v1.5/bundle.schema.json)와 판독기는 [발행자 사본](https://github.com/biwoom/jungto-studies/tree/6d2ef651c4d640873e16e9fc0f3a43ee11b77983/schema/v1.5)과 대조한다. 옛 판을 포함해도 판별 단계 설명은 해당 판의 규칙을 따른다.
- 편별 기본판, 고정 주소, 전사와 구절, 주석 부착점, 직전 발행판과의 관계, D3~D5 감수·협의의 공개 요약과 모델 근거를 검사한다. 이설이 있는 항목은 인간의 판정과 연결 각주가 모두 필요하다. 비공개 토론이나 내부 경로를 노출하지 않는다.
- 1.5.0에서는 해당 판의 D4-C 또는 D5-C 완료일과 명세의 `closed`, 확인서의 `approved_on`과 `date`를 구분한다. 협의 완료일 ≤ 마감일 ≤ 현재 묶음 공개 승인일 ≤ 묶음 발행일이어야 한다. 이전 판에는 최초 발행일을 유지한다. 구판 시범본에 새 묶음 승인일을 소급하지 않는다.
- 부분수용은 `accepted`, `excluded`, `unresolved`에 수용·기각·미결 범위를 각각 적고, 미결이 없다면 ‘없음’으로 표시한다. 이설은 사람의 판정과 근거, 해당 구절에 붙은 역주 또는 교감주를 대조한다.
- `npm run translation:test`의 [1.5.0 검사](../../ol-core/scripts/check-translation-v15.mjs)는 임시 저장소에서 기존 10판과 D4·R1·R2의 공존, 최신판, 자료 변조와 부적합한 발행의 거절을 확인한다. 합성 자료는 운영 등록이나 잠금 갱신에 사용하지 않는다.

## 다언어 공개 규격 2.0.0

[공통 연동 매뉴얼](biwoom-translation-integration-manual.md)에 따라 발행 확인서로 규격을 선택한다. 데이터 목록과 판 명세, 서지의 work 및 language를 일치시키고 편별 최신연구본 호환 키, 판의 부모와 변경 전후, 첫 D1·D2·D3 동시 공개, D5와 R의 일치 및 파일별 해시를 검증한다. [공통 규격 파일](../../ol-core/scripts/lib/translation-v1/v2/bundle.schema.json)과 판독기를 변경할 때는 발행자 측의 동일 파일과 대조한다. 검토용 렌더링은 [격리 검사](../../ol-core/scripts/check-translation-common.mjs)에서 실행한다. 사이트 운영 등록에는 항상 승인된 Git 커밋과 확인서가 필요하다.

## 발행판과 선택 약어표의 관계

`npm run translation -- check`는 등록한 번역판과 선택 약어표를 함께 검증한다. 아래 초기 수집기 단독 검사는 약어표를 검사하지 않는다. 약어 규격 `biwoom.abbreviations/v1`은 번역 계약과 독립적이다. 원본 바이트의 해시와 UTF-8, 고정한 Draft 7 스키마, 대상 잠금 여섯 값, 분류·항목 ID와 분류별 기호 중복, 적용 편과 공개 단계, 판별 `metadata.sigla`, 확인서에 등재된 근거 경로를 검사한다. 외부 스키마를 가져오지 않는다.

현행 리더는 D0 전사판, D1·D2·D3 연구본, D4·D5·R 검수본을 구분한다. D2는 ‘AI 재검토본’, D3는 ‘AI 교차감수본’으로 표시한다. 일반 주소와 검색은 `readingEdition()`으로 편별 최신 공개판을 연다. 판과 상태는 `editionSelection()`, 최신연구본 계산은 `latestEdition()`을 사용한다. 고정 주소와 날짜별 특별 발행의 구성은 보존한다. 기존 규격의 `default`는 발행 확인서와 목록의 일치 검사에 사용한다. `npm run translation:test`의 가상 판과 손상 사례는 임시 폴더 또는 메모리에서만 만든다.

## 판별 사용 모델과 운영 규칙

[모델 처리](../../ol-core/scripts/lib/translation-v1/models.mjs)는 검증된 공개판의 `runs.jsonl`을 읽는다. 종전 규칙에서 D1·D2는 해당 단계, D4는 A 독립 검토·B 근거 검토·D4 협의 주모델로 구분한다. 인간 감수 단계는 직접 기록된 보조 모델만 표시한다. 미확인 값, 다른 판의 기록, 모의 입력은 모델명으로 사용하지 않는다. 실행 기록에 없는 협의 모델을 추론하지 않는다.

권두 01–05의 C01 D1·D2 p001은 예외적으로 공개 기획안에 수록된 확인 표를 인용한다. 기록의 작업일, 사후 확인일, 판 발행일을 구별한다. [출처 검사](../../ol-core/scripts/check-model-source.mjs)는 번역 저장소의 지정 공개 커밋에서 `docs/versions.json`과 기획안 원문을 읽어 파일 해시, 번역 목록 해시, 편별 판 명세 및 인용값을 재검산한다. 일상 빌드는 기획안을 내려받지 않는다.

~~~sh
REPO="../biwoom-translation/한국어번역-프로젝트/정토종문헌번역및연구"
node ol-core/scripts/check-model-source.mjs "../biwoom-translation/biwoom-publications/jungto-studies" a118fd79e29f7eda30b81291f978dfe05abec46f
npm run translation -- check
npm run translation:test
npm run build
npm run check:built
~~~

[호환 판독기](../../ol-core/scripts/lib/translation-v1/v1.2/reader.mjs)와 스키마도 위 커밋의 `schema/v1.2/`와 대조한다. 확인서가 지정한 규격과 SHA-256, Git 객체를 검사한다. 다음 명령의 두 번째 인수는 번역 프로젝트 `check_headings.py --fixture`로 별도 생성한 모의 묶음 경로이다. 기존 10판 복원 뒤 성시 중각서의 C01 D1·D2 규칙 0.5와 D3–R1 규칙 0.6, 각주·제목·대조·모의 모델 배제를 검사한다. 운영 등록 없이 임시 디렉터리에서 렌더링한다.

~~~sh
PUB="$REPO/publication"
npm run translation:headings -- "$PUB" "$PUB/development/headings-v1.2"
~~~

## 과거 규칙 0.7의 D3 동시 공개 시안 검사

이 시안에서 신규 편·주기는 D3 인간 1차 전편 감수 완료와 공개 승인 이후 D1·D2·D3의 p001을 같은 묶음에 같은 날 처음 공개한다. 이미 공개한 정토십요 권두 5편 C01 D1·D2 p001은 명세 해시를 대조해 보존한다. 원자료의 구명칭은 검증 후 표시 단계에서만 바꾼다. 1.3.0-rc.1의 [판독기](../../ol-core/scripts/lib/translation-v1/v1.3/reader.mjs)와 [스키마](../../ol-core/scripts/lib/translation-v1/v1.3/bundle.schema.json)는 발행자 측 시안과 바이트 단위로 대조한다. 정식 배포와 잠금 갱신은 별도 절차다.

생산자 측 `translation/tools/check_headings.py --fixture`로 만든 0.7 모의판을 아래처럼 검사한다. 0.6 모의판은 앞 절의 1.2 경로를 유지한다.

~~~sh
npm run translation:headings -- "$PUB" "$PUB/development/headings-v1.3" v1.3
~~~

## 편집 소제목 1.1.0 시안 검사

사이트 루트에서 다음 명령을 실행한다. 번역 프로젝트의 경로는 실제 위치에 맞춘다. 외부 개발 자료는 이 검사에만 필요하다.

~~~sh
PUB="../biwoom-translation/한국어번역-프로젝트/정토종문헌번역및연구/publication"
npm run translation -- ensure
npm run translation -- check
npm run translation:headings -- "$PUB"
~~~

[개발 검사](../../ol-core/scripts/check-translation-headings.mjs)는 [시안 판독기](../../ol-core/scripts/lib/translation-v1/v1.1/reader.mjs)와 [스키마](../../ol-core/scripts/lib/translation-v1/v1.1/bundle.schema.json)의 원본 일치를 확인한다. 승인된 권두 D1·D2 10판은 최초 판독기의 본문·각주·제목과 대조한다. 별도 입력 `development/headings-v1.1`은 `simulation`으로만 연다. 성시 중각서 모의 D1~R1의 30방향 대조, 각주 좌표, 판 전환과 수정 이력을 검사한다. 실제 Astro 구성요소를 임시 디렉터리에 렌더링하고 목차·각주 링크와 앵커를 검사한 뒤 삭제한다.

- `readerDocument()`는 각 판의 `outline(view)`에서 제목·본문 조각을 구절 ID로 결합한다. `headings`가 없으면 전사판의 `title`, 있으면 배열 전체를 사용한다. 첫 제목은 2단계·위치 0이며 후속 제목은 2~3단계다. 위치는 각주와 제목을 제외한 역문 코드 포인트 수이다. 같은 위치에 있으면 배열 순서를 유지한다.
- 목차의 `segment`로 원면과 구절을 찾고 `id`로 판 안에서 이동한다. 추가 제목의 `-h2`는 두 번째 제목을 뜻한다. 목차 깊이는 `level`이다. 대조판에는 판 접두어를 붙인다. 장기 인용과 판 전환은 구절 ID를 사용한다.
- 같은 구절의 역문·주석과 `field="headings"` 변경을 모두 남긴다. D4 소제목 협의는 `target`과 0부터 세는 `heading_index`로 연결한다. D5와 R1 계승을 검증한다. 특별 발행은 발행일에 고정한 목록을 사용한다.

## 최초 권두 5편 수집기의 개별 검사

최초 발행의 세부 검증을 재현할 때만 다음 명령을 쓴다. `CANDIDATE`는 심사할 묶음의 `package` 디렉터리이며 `check-candidate`는 사이트 캐시와 공개 경로에 쓰지 않는다.

~~~sh
node ol-core/scripts/lib/translation-v1/front-release.mjs check-candidate "$CANDIDATE/data"
node ol-core/scripts/lib/translation-v1/front-release.mjs check-git "$BARE_REPO" "$PIN"
node ol-core/scripts/lib/translation-v1/front-release.mjs check
~~~

## 개발용 모의 자료 시작하기

사이트 루트에서 다음 명령을 실행한다. 상대 경로는 사이트 루트 기준이다. 외부 번역 프로젝트를 다른 경로에 두었으면 `publication`의 절대경로를 지정한다.

~~~sh
PUB="../biwoom-translation/한국어번역-프로젝트/정토종문헌번역및연구/publication"
node ol-core/scripts/check-translation-v1.mjs "$PUB"
node ol-core/scripts/check-translation-v1.mjs "$PUB" 02 C01/D5/p001 FRONT-02-038
node ol-core/scripts/check-translation-v1.mjs "$PUB" 04 C01/D4/p001 FRONT-04-003
~~~

[서버 판독기](../../ol-core/scripts/lib/translation-v1/reader.mjs)와 [JSON Schema](../../ol-core/scripts/lib/translation-v1/bundle.schema.json)는 번역프로젝트 `publication/contract/v1/`의 동일 사본이다. [검사 명령](../../ol-core/scripts/check-translation-v1.mjs)은 양쪽 규격과 검증 코드의 바이트를 대조한다. 사본이 다르면 배포를 진행하지 말고 정본에서 버전과 함께 갱신한다. 사이트에 이미 설치된 Ajv 8을 사용한다.

## 모의 자료에서 판독기 동작 확인

~~~js
import { openBundle, compareVersions } from './lib/translation-v1/reader.mjs';

const library = openBundle(absoluteDevelopmentRoot, {mode: 'simulation'});
const revised = library.get('02', 'C01/D5/p001');
const previous = library.get('02', 'C01/D4/p001');
const parallel = compareVersions(previous, revised);
~~~

- `absoluteDevelopmentRoot`는 `publication/development/v05`다. 5편 D1·D2 원고와 D3–R1 모의 단계를 함께 제공한다. `publication/staging/v05`는 `mode: 'preview'`로 여는 실제 D1·D2 내부 검토본이다. 첫 화면에 `manifest.warning`과 판명·주기·모의 여부를 표시한다. `catalog.units[번호].default`는 각각 R1과 D2다.
- 이 모듈은 서버·개발 CLI에서만 사용한다. 데이터를 `content`, `ol-core/public`, `dist`에 넣지 않는다. 현재 공개 라우트·사이트맵·검색·배포·레지스트리는 바꾸지 않았다. 공개 승인 전에는 정적 페이지를 생성하지 않는다. 개발 자료를 전체 JSON으로 브라우저에 직렬화하지 않는다.
- `segments`는 원서주를 포함한 전체 구절, `body`는 원서주 번역의 중복을 덜어낸 독서 순서다. `role`은 main·inline·note다. `inline`은 표제나 서명 곁에 둔다. 원서주 한문은 `source.parent`에 연결한다. `translations[].parts`에서 `text`는 그대로 이스케이프해 출력하고 `noteId`는 `notes`의 해당 ID를 가리킨다. 표시에 쓸 번호와 원래 주석 ID를 분리한다. 동일 위치의 여러 주석은 `order`를 따른다.
- 기존 TextReader의 렌더링 결과를 ReaderBody가 분해하는 경로와 구분한다. 구조화 본문은 마크다운 문자열이나 HTML로 다시 파싱하지 않는다. 기존 원문 전환 기능을 재사용할 때는 `data-reader-original`과 한문 영역 ID를 준다. 두 판을 한 화면에 놓으면 판 키를 DOM ID 앞에 붙여 각주 왕복 대상이 겹치지 않게 한다.
- `changes`는 이전 판과의 비교 자료다. D2에는 유지한 구절도 있다. `reviews`, `decisions`, `runs`는 D4에서 확인한다. R1에서 과거 처분을 볼 때 같은 주기의 D4를 별도로 연다. `uses`는 C01/D2 좌표다. D3 이후 원문자열의 위치에 재적용하지 않는다.

## 수정 변경사항

### 2026-12-17 — 이전판 목록

단계별 최신판만 리더에서 열고 이전판 주소는 해당 판의 목록 항목으로 연결한다.

### 2026-12-17 — 단계 지정 공개

책임자의 단계 지정 지시로 발행하고 전사판·연구본·검수본의 근거와 태그를 대조하도록 정리했다.

### 2026-12-17 — 중앙 관리와 발행판 대조

중앙 지시, 공개 저장소와 사이트의 승인 범위 및 3자 대조 절차를 구분했다.

### 2026-12-17 — 공통 공개 규격 4.0.0

4.0.0 지문 일치, 모의 Git과 동일·교정 빌드 대조 명령을 추가했다.

### 2026-12-16 — 기존 번역 보존과 증분 빌드

본문·리더·검색의 재사용 범위와 잠금 검증을 명시했다.

### 2026-12-16 — 삼론학 문헌별 공개판

총서 판독기의 입력과 문헌별 검증 기준을 기록했다.

### 2026-12-15 — 권두 감수이력과 1.5.0 승인일

감수이력의 시범본·현행 기준 구분, 발행 관련 날짜와 부분수용 세 범위의 검증 및 표시 기준을 추가했다.

### 2026-12-15 — 정토십요 v0.10과 권두 시범본

1.5.0 수신과 격리 시험, 구판과 새 판의 구분을 추가했다.

### 2026-12-15 — 최신연구본과 규칙 0.7

연구본 표시와 동시 공개의 검증 범위, 계약 1.3.0-rc.1 격리 검사 방법을 추가했다.

### 2026-12-14 — 기획안의 사후 확인 정보

기획안 인용 검사, 실행 정보 우선순위와 1.2.0-rc.1 규칙 혼합 시험을 추가했다.

### 2026-12-14 — 생산자와 다언어 연동 검사

공개 규격 2.0.0과 격리 검사 경로를 추가했다.

### 2026-12-14 — 판별 편집 소제목

공개 1.0.0과 개발 1.1.0의 입력·검증 경로, 목차와 소제목 협의의 표시 규칙을 구분했다.

### 2026-12-14 — 프로젝트 약어표와 열람판 선택

번역판과 선택 약어표의 개별 검사 범위와 편별 판 선택 함수를 구분했다.

### 2026-12-13 — 운영 절차 분리

저장소 연결과 갱신 절차를 공통 연동 매뉴얼로 옮겼다.

- 2026-12-13 · 프로젝트 등록·갱신, 승인 확인서와 고정판 보호, 당시의 판 선택 및 두 판 대조를 문서화했다.

- 2026-12-13　실제 발행·재수집 결과와 [사이트 개편 인계문서](jungto-reader-handoff.md)를 연결하고 판별 주석 경로를 명시했다.

- 2026-12-13　권두 C01 공동 발행 후보 점검, Git 커밋별 수집과 리더기 데이터 가공 절차를 기록했다.

- 2026-12-13　권두 5편의 로컬 D1–R1 검증과 단일 구절 열람 명령을 추가했다. 실제 발행과 리더기 화면 변경은 별도 작업이다.
