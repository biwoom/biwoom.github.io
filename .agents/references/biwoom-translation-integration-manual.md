# 비움 역경프로젝트 공통 연동 매뉴얼

## v1.17 · 개인 역경실의 네 문헌 연동

2026-12-21 · [표시 원칙](translation-terms.md)과 [판 목록](../../ol-core/public/translation/editions/catalog.json)을 따른다. 종전 등록기와 아래의 4.0.0 규칙은 해당 형식의 발행물을 읽고 확인하는 데 사용한다.

1. 원고와 감수 기록은 작업실에 둔다. 공개 지시가 지정한 문헌·편·판에 한해 공개용 자료만 사이트의 `ol-core/public/translation/editions`에 반영한다. 파일명은 `edition.json`, `checks.json`, `manifest.json`이다. 원문을 표시하는 경우에만 `source.json`과 `alignment.json`을 한 쌍으로 넣는다. `pali-roles.json`에서 표제와 원문 연결구를 구별한다.
2. 주소 대장에 있는 685개 ID와 각 원고의 SHA-256을 유지한다. 원래 판은 종전 주소, 추가 검토본은 그 아래 `editions/C01/D2/p001/`로 연결한다. 같은 한문과 구절 순서를 확인한 판끼리 대조한다. 『삼론현의』 신역본은 별도 계열로 유지한다. 한국어만 제공하는 『마하붓다왐사』에는 원문이나 원문 대조 기능을 넣지 않는다.
3. 공통 단계표 JSON과 독자용 Markdown을 함께 내보낸다. 표시용 정의와 공개 JSON이 일치해야 한다. 판을 갱신할 때에는 이전 내용을 덮어쓰지 않고 새 번호와 해당 판의 경로·지문을 등록한다. 새 계열이나 추가 발행 차수는 시험 사본에서 먼저 경로와 비교 범위, 이전판 목록 및 검증 기준을 갱신한다.
4. `npm run check`, `npm run typecheck`, `npm run build:site`, `npm run check:built`를 실행한다. [네 문헌 검사](../../ol-core/scripts/check-personal-editions.mjs)는 발행 자료에서 원고를 복원해 지문과 대조하고 페이지별 감수이력·원문·판 선택·각주와 숨긴 안내문을 검사한다. 누락이 있으면 해당 발행 자료와 목록을 함께 복구한다. `npm run check:registry`로 인용 주소와 레지스트리도 확인한다.

## 이전 규격 연동 기록

문서 버전 v1.16 · 공통 발행 4.0.0 · 총서 3.1.0 · 정토십요 1.0.0, 1.5.0 · 다언어 발행 2.0.0 · 개발 시안 1.1.0, 1.2.0-rc.1, 1.3.0-rc.1 · 2026-12-17 · BIWOOM Astro / ol-core · [운영 사이트](https://biwoom.github.io/)

## 적용 범위

- [역경 단계와 판본명](translation-terms.md)을 적용한다. D0 저본 확인과 원문 전사, D1 AI 초역, D2 AI 초역 재검토, D3 AI 교차감수와 토론, D4 인간 1차 전편 감수 · 원문 대조, D5 인간 2차 전편 감수 · 한국어 윤문, R 역경 완료 및 편집 마감 순이다. 판 선택에는 AI 초역본·AI 재검토본·AI 교차감수본 등 판본명을 쓴다. 인간 감수자가 D4와 D5에서 주모델과 협의해 역문과 주석을 최종 판정한다.
- 인간책임자가 문헌·편과 단계를 지정한 공개 지시가 곧 승인이다. 현재와 향후 모든 문헌의 편마다 단계별 최신판만 문헌 목록·판 선택·대조에 표시한다. 같은 단계에서는 주기와 공개 번호를 숫자로 비교하고 R은 가장 최근 마감 차수를 따른다. 주기·단계·공개 번호를 생략하지 않는다. 공개판을 만들 때 문헌별 이전판 목록도 생성한다. 판 선택에는 비움의 단계별 최신판 링크만 둔다. 이전판 고정 주소와 구절·각주 링크는 상단 ‘이전판 목록’의 해당 판으로 이동한다. 이전판 본문과 각주는 GitHub 고정 커밋에서 제공하며 리더 본문은 생성하지 않는다. 추가 결재 없이 해당 판을 만들어 공개 저장소에 저장하고 비움사이트에 연결한다. 역경·준비·시험 지시만으로는 공개하지 않는다. D0은 원문 표시·재배포가 허용된 전사판이다. D1·D2·D3는 연구본, D4·D5·R은 검수본이다. D3는 교차감수와 토론을 마친 D2 문안이다. D4·D5 기명 확정과 R 편집 마감을 유지하고 D4에는 ‘한국어 윤문 전’을 표시한다. 기존 정토십요 권두 01~05편의 C01 D1·D2 p001 10판은 ‘시범본 · 예외 공개 · 인간 전편 감수 전’을 명시하고 명세, 고정 주소와 당시 규칙을 보존한다. 다른 편·주기·정정판에 예외를 확대하지 않는다.
- 편별로 공개된 판 중 주기, 단계(D0~D5, R), 공개 번호가 가장 앞선 한 판을 일반 주소와 검색에 연결한다. 이전 판의 태그와 고정 주소, 발행 당시의 설명을 보존한다.

정토십요 제1요의 호환 시험은 [기획안과 발행 도구](https://github.com/biwoom/jungto-studies/tree/6d2ef651c4d640873e16e9fc0f3a43ee11b77983)의 규칙 0.10과 규격 1.5.0을 사용했다. 실제 승인본과 확인서를 인계받기 전에는 현행 1.0.0 잠금을 유지한다. 시범본은 저장소·편·주기·단계·공개 번호와 최초 명세 해시를 모두 대조한다. 옛 규격의 D1·D2·D3 동시 공개 검사는 그 규격을 쓰는 자료에만 적용한다.

권두 시범본의 감수이력은 공개된 D1·D2를 먼저 표시하고 발행 당시 절차는 접어 둔다. 도움말에서도 현행 D3 교차감수와 인간 D4·D5를 안내한다. [시범본 대조 메모](https://github.com/biwoom/jungto-studies/blob/6d2ef651c4d640873e16e9fc0f3a43ee11b77983/docs/front-review-guide.md)와 최초 발행 자료를 구분한다. 권두 일반 주소 5곳과 고정 주소 10곳에서 실제 단계, 변경 건수, 각주와 근거 링크를 확인한다.

기존 1.5.0 호환 시험에서는 D4-C 또는 D5-C 완료일, 마감일, 현재 발행 묶음의 공개 승인일과 발행일 순서를 검사한다. 기존 판의 발행일은 원래 날짜를 유지한다. 인간 판정과 검증한 이설의 연결, 부분수용의 수용·기각·미결 범위를 확인한다.

이 문서는 비움의 역경프로젝트를 새로 연결하거나 기존 프로젝트의 발행판을 갱신할 때 적용하는 정식 작업 규칙이다. 에이전트는 작업 전에 이 문서와 [콘텐츠 관리 매뉴얼](biwoom-content-management-manual.md)을 읽고 [등록 목록](../../ol-core/scripts/lib/translation-v1/projects.json)에서 기존 문헌과 중복되는지 확인한다. [데이터 규격과 개발 검사](translation-v1.md)는 기술 참고 자료다.

1. 비움 사이트의 `main`에서 현재 변경사항과 원격 상태를 확인한다. 사이트에 등록하기 전에 문헌 ID, 공개 저장소, 발행명과 커밋, 추가되는 편·판 및 기존 고정판 검증 결과를 확인한다.
2. 기존 수집기와 규격 검사를 재사용한다. 다른 데이터 형식, 내부 감수 자료 또는 미승인 자료를 우회 등록하지 않는다.
3. 등록 후 최신 공개판·고정판·대조·각주·검색과 공개 범위를 검사한다. 작업 결과에는 변경한 등록 정보와 검증 결과를 남긴다. `main` 푸시는 자동 배포를 시작하므로 사용자가 요청한 범위에서만 전송한다.

## 중앙 관리와 공개 등록의 경계

- 중앙의 모델 권한과 최초 작업지시는 지정한 자료와 단계에서만 유효하다. 기본 종료점은 D3 준비다. `D3-read` 대기는 독립독해 완료를 뜻하지 않는다. 실제 D3 개시 시 책임자가 부모델을 지정한다. D4·D5의 인간 검토와 기명, R 마감, 발행, GitHub 전송과 사이트 등록을 구분한다.
- 발행자는 승인된 마감 원고, 자료별 표시·검색·배포 범위, 발행 명세와 문헌 목록의 지문을 확인한다. 사이트는 공개 Git의 승인 확인서와 고정 커밋을 대조한다. 개인 기록·세션·작업지시·승인서 원본을 이 저장소에 복사하지 않는다.
- 4.0.0 신규 등록은 다음 절만 따른다. 이전 규격의 명령은 해당 계열을 복구·대조할 때만 사용한다. 기존 번역 보존본은 별도 등록이다. 배포 전에는 [세 곳의 대조 기록](publication-alignment.md)을 참고한다. 문서가 바뀌어도 검증한 판이 같으면 등록을 유지한다.

## 4.0.0 신규 공개판 연결

[공통 검증기](../../ol-core/scripts/lib/translation-v1/v4/contract.mjs)와 같은 규격으로 만든 공개 자료만 받는다. [설계와 단계](biwoom-unified-publication-design.md), [실행 예시](biwoom-unified-publication-examples.md), [기술 검사](translation-v1.md), [전환 결과](publication-v4-verification.md)를 함께 본다. 엔진 작업실에서는 `biwoom-translation-engine/publication_v4/README.md`를 따른다. 사이트 저장소는 엔진이나 인접한 비공개 작업실 없이 빌드할 수 있어야 한다.

### 소개와 첫 등록

1. 새 문헌이면 `content/text/분류/문헌/index.md`에 `libraryKind: text` 또는 `libraryKind: literature`, 원제·원제 언어·서지·설명을 쓴다. `npm run prepare:content` 후 `content-registry.json`의 소개 ID를 확인한다. 기존 문헌은 같은 소개 ID를 쓴다. 기존 저술 모음에 편입하려면 확인한 모음 ID를 `seriesIds` 배열에 지정한다. 상세 서지는 소개 본문에 적는다. 공개판이 있으면 본문 길이와 관계없이 출처·발행 기록 링크를 표시한다. 비공개 소개와 분류를 사용하지 않는다.
2. 발행자에게 공개 저장소, 대문자 문헌 코드, 등록할 편·판 목록, 승인 확인서와 40자리 Git 커밋을 받는다. `publication/catalog.json`에서 해당 문헌이 같은 소개 ID를 가리켜야 한다. 지정한 단계의 완료일·공개 지시일·발행일과 공개 범위를 확인한다. 미리보기와 시험 작업실은 운영에 등록하지 않는다.
3. 아래에서 `REPO`는 `biwoom/저장소`, `WORK`는 문헌 코드, `WORK_ID`는 소개 ID, `ID`는 사이트 계열의 영구 ID다. `ORDER`는 같은 문헌에서 겹치지 않는 1~9999 사이의 정수다. 확인한 값을 쓴다.

~~~sh
npm run translation -- ensure
npm run translation -- publication inspect --repo "$REPO" --work "$WORK" --work-id "$WORK_ID" --commit "$COMMIT"
npm run translation -- publication register --id "$ID" --repo "$REPO" --work "$WORK" --work-id "$WORK_ID" --commit "$COMMIT" --order "$ORDER" --part 신역
~~~

`inspect`는 임시 수신 후 등록과 캐시를 바꾸지 않는다. `register`는 [등록 목록](../../ol-core/scripts/lib/translation-v1/projects.json)에 행 하나를 추가한다. `lock`은 현행 커밋과 4개 지문을, `origins`는 편·판별 최초 확인 커밋을 보관한다. 이름·ID·권품 순서·일반 주소·고정판·경고와 파일 범위를 대조한다. 한 저장소의 다른 문헌은 별도로 등록하기 전까지 공개 대상이 아니다.

### 후속 편과 교정

~~~sh
npm run translation -- publication updates --id "$ID"
npm run translation -- publication upgrade --id "$ID" --commit "$COMMIT"
npm run translation -- check
npm run translation:test
npm run build
npm run check:built
~~~

`updates`에서 `added`, `affected`의 전후 판, 표시 범위, 경고와 목차 영향을 검토한다. 변경된 판의 일반·고정 주소와 의존하는 목차·검색을 점검한다. `upgrade`에는 기존 저장소·문헌 코드를 다시 지정하지 않는다. 같은 문헌의 확인서가 바뀌지 않았다면 그 행을 갱신하지 않는다. 새 자료를 기존 경로에 덮어쓰지 않는다. 소개가 그대로인 후속 등록은 `projects.json`만 수정한다. 신규 문헌은 소개와 자동 생성 주소 대장을 함께 커밋한다. 공개 지시는 해당 GitHub 전송과 사이트 등록까지 포함한다. 브라우저 시험은 별도 요청을 따른다.

### 이전판 목록과 고정 주소

[목록 검증기](../../ol-core/scripts/lib/translation-v1/previous-editions.mjs)는 발행기가 만든 `publication/previous-editions/<WORK>.json`을 검사한다. 형식은 `biwoom.previous-editions/1`이다. 4.0.0을 등록하거나 승계하면 목록이 비어 있어도 파일이 있어야 한다. 권두의 1.0.0 단독 등록과 기존 번역 보존본은 종전 방식으로 검증한다.

1. 일반 발행은 `publication inspect` 또는 `updates`에서 판별 추가와 단계별 현행판(`currentEditions`), 이전판 이동(`retired`)을 확인한다. 읽기 문서가 있으면 해당 커밋에서 문서와 판 파일을 함께 받아 지문을 확인하고 목록 전용 캐시에 보관한다. 오프라인 검사에서도 두 파일을 대조한다. `register`와 `upgrade`에서 `previousEditions.commit`과 `sha256`을 함께 등록한다. 이전판이 있는 문헌에만 리더 상단 탭과 `/text/library/<문헌토큰>/editions/`를 만든다.
2. 최초로 목록만 추가할 때는 엔진의 `python3 -B -m publication_v4.backfill "$CHECKOUT" "$WORK"`로 발행한 문헌의 목록을 생성하고 Git에 기록한다. 사이트에서 아래 명령으로 목록만 연결한다. 별도 판 번호나 새 발행 확인서를 만들지 않는다. 이때 등록된 총서·문헌·확인서·판 파일의 잠금과 최초 출전은 그대로 둔다.
3. `npm run translation -- check`, `npm run translation:test`, `npm run build`와 `npm run check:built`를 실행한다. 이전판 고정 주소, 각주·구절을 포함한 예전 링크와 `/hub/` 경로는 같은 목록의 판 앵커로 이동한다. 원래 쿼리와 구절 해시는 넘기지 않는다. 기본 검색과 사이트맵은 편별 일반 주소 한 건을 유지한다. 목록이나 이동 문서를 문헌 편수에 더하지 않는다.

~~~sh
npm run translation -- publication history --id "$ID" --commit "$HISTORY_COMMIT"
~~~

원격 전송 전의 로컬 대조에는 위 명령에 `--checkout "$CHECKOUT"`을 덧붙인다. 같은 공개 저장소의 Git 객체만 사용한다. CI는 이 옵션을 거부한다. 원격 빌드 전에 해당 목록 커밋을 공개 저장소에 먼저 전송해야 한다. 원격 전송은 요청 범위에 따른다. 잠금·이전판 집합·출전이 다르면 직전 정상 등록과 해당 캐시를 점검한다. 누락된 목록을 추정하거나 구판을 리더로 연결하지 않는다.

### 기존 형식과 복구

- 기존 계열은 아래 1·1.5·2·3.1 경로를 유지한다. 기존 계열의 승계도 공개 지시의 범위 안에서 처리한다. 발행자는 `legacy.lock_sha256`에 예전 잠금 객체의 `JSON.stringify` UTF-8 지문과 `legacy.units`에 승계할 기존 전체 편 키를 넣는다. 저장소와 소개 ID를 유지한다. 구판에 문헌 코드가 없는 경우 최초 승계 때만 `publication updates --id "$ID" --work "$WORK"`로 검사한 뒤 `publication upgrade --id "$ID" --work "$WORK" --commit "$COMMIT"`으로 지정한다. 기존 행은 `legacy`에 보존하며 판별 자료는 원래 판독기로 읽는다. 같은 편 승계는 동일 저본 근거가 있을 때만 허용한다. 3.1에서 위치만 공개한 편은 원문을 복제하지 않고 기존 구절 ID와 행 좌표를 순서대로 대조한다. 약어표가 있는 구판은 표와 그 표의 출전 커밋을 함께 보존하고 해당 구판의 편에만 적용한다.
- 원본 오류는 배포를 중단한다. 해당 커밋을 다시 수신해 `sync`와 `check`로 확인한다. 원격 연결이 끊겼다면 검증한 동일 잠금의 원본이 있을 때만 `ensure`를 쓸 수 있다. 파생 결과는 `npm run build:full`로 다시 만든다. 등록 실패 시 기존 정상 행과 주소를 대조한다. 복구할 때는 정상 등록과 소개·주소 대장을 함께 검토하며 이미 발행한 고정 주소와 권리 철회 범위를 지킨다.
- 기존 번역은 신역과 별도 목차에 남는다. 문헌별 원전의 재배포 허용 범위만 표시한다. 공개하지 않는 원문과 참고 자료, 판정서, 개인 정보, 작업실 경로를 저장소와 캐시·HTML·검색에 싣지 않는다.

## 기존 번역 보존본

[translation-archive](https://github.com/biwoom/translation-archive)는 이미 공개한 Markdown 네 종을 보존한다. 최초 커밋은 `a5a699a8e4925675b3129ceb51cf162af48b14fd`이다. 삼론현의 19편, 대승현론 53편, 마하붓다왐사 239편, 담마빠다이야기 374편이다. 각 문헌의 소개와 기존 레지스트리 항목을 유지한다. 신역의 `projects.json`에는 승인된 발행판만 등록한다. 종전의 감수 기록은 D·R에 배정하지 않는다.

1. 교정할 때 역경 작업실의 `biwoom-publications/translation-archive`에서 기존 경로의 원고와 `catalog.json`만 함께 수정한다. 지문은 원본 바이트의 SHA-256이다. 변경한 편의 `bytes`, `hash`, `updated`를 고치고 수정 근거를 기록한다. 기존 주소와 최초 날짜는 고정한다. 기존 자료의 정정과 신규 신역 발행을 구별한다.
2. 요청 범위의 교정본을 전송한 뒤 [잠금](../../ol-core/scripts/lib/translation-archive.lock.json)의 `commit`과 `catalog_sha256`을 원격의 전체 커밋과 목록 파일 지문으로 갱신한다. [주소 대장](../../content-registry.json)의 같은 경로에 교정한 `hash`와 `updated`만 일치시킨다. 경로·ID 변경이나 문헌별 수량 증감은 이 절차에 포함하지 않는다.
3. 사이트 루트에서 `npm run archive -- ensure`와 `npm run archive -- check`를 실행한다. [수신기](../../ol-core/scripts/lib/translation-archive.mjs)가 일반 파일과 경로·수량·지문·대장을 검증한다. 캐시가 손상된 경우 `npm run archive -- sync`로 같은 커밋을 다시 받는다. 실패 시 잠금과 대장을 직전 정상 조합으로 함께 복원한다.
4. `npm run check`, `npm run typecheck`, `npm run build:site`, `npm run check:built`로 기존 번역과 신역을 함께 검사한다. 이관이나 캐시 규칙 변경 시에는 [전체·반복 빌드 대조](translation-archive-plan.md)도 수행한다. 사이트 잠금과 주소 대장을 함께 커밋한 뒤 `npm run check:registry`로 확인한다.

## 삼론학 총서 3.1.0

[삼론현의 연구본](https://github.com/biwoom/samnom-studies/commit/1f4725aa73bb2987b14e966f5375a3d9ef9c338c)은 4.0.0으로 승계했다. `samnon-sl13`의 `legacy`에서 [이전 시범판](https://github.com/biwoom/samnom-studies/commit/dd5efc57b296c22ecd71b4885a9069a0e8a55526)을 대조하고 `origins`에서 D1 p001·D2 p003의 첫 등록 커밋을 대조한다. 후속 공개판은 위 `publication updates`와 `publication upgrade` 절차를 따른다.

아래는 이미 발행한 총서의 복원·대조 경로다. SL13 p001과 p002는 각각 당시 승인 기록과 고정 지문을 대조한다. SL02 등 새 문헌의 첫 승인판은 4.0.0의 `publication/works/`와 `publication register`를 사용한다. 기존 3.1.0 자료는 `works/`에 유지한다. 등록 ID의 `samnon`과 저장소명의 `samnom`은 서로 바꾸지 않는다.

- 삼론학 총서는 `biwoom/samnom-studies` 한 곳에서 문헌 코드별로 등록한다. 삼론현의 SL13 첫 편 001은 4.0.0의 D1 p001과 D2 p003 연구본을 등록했다. 일반 주소와 검색은 D2 p003을 연다. 3.1.0의 C01/D2/p001과 C01/D2/p002는 각각의 지문과 고정 주소, ‘시범판 · 인간 전편 감수 전’ 표시를 보존한다. 신규 판은 4.0.0으로 등록한다. CBETA 저본은 위치와 제공처 링크로 안내한다.
- [총서](https://github.com/biwoom/samnom-studies)는 문헌마다 `works/문헌코드/catalog.json`, `releases/`, `data/`를 둔다. [사이트 등록 목록](../../ol-core/scripts/lib/translation-v1/projects.json)은 문헌별로 한 행을 둔다. 하나의 커밋에 두 문헌이 있어도 각 문헌의 갱신 시점은 독립적이다. 목록에 없는 문헌은 자동으로 싣지 않는다.
- 삼론현의는 `samnon-sl13` · `SL13` · `text-2232d4ff6b88a8` · 2 · 신역이다. 기존 번역 19편은 보존한다. 대승현론은 실제 발행한 뒤 `samnon-sl02` · `SL02` · `text-cf06bceeef0f8e`로 별도 등록한다. 두 문헌 모두 기존 소개를 사용한다.
- GitHub의 승인된 40자리 커밋을 확인하고 아래 명령 중 해당 작업만 실행한다. 구판 등록을 재현할 때는 미등록 상태에서 `register-work`를, 종전 등록이 있는 경우 `upgrade-work`를 사용한다. 같은 저장소의 다른 문헌만 바뀌었으면 해당 문헌의 등록을 유지한다.

~~~sh
npm run translation -- inspect-work biwoom/samnom-studies SL13 text-2232d4ff6b88a8 "$COMMIT"
npm run translation -- register-work samnon-sl13 biwoom/samnom-studies SL13 "$COMMIT" text-2232d4ff6b88a8 2 신역
npm run translation -- upgrade-work samnon-sl13 biwoom/samnom-studies SL13 "$COMMIT"
~~~

`npm run translation -- ensure`로 필요한 판을 받고 `npm run translation -- check`와 `npm run translation:test`로 지문·판 보존·문헌 분리를 확인한다. 빌드 뒤 소개 페이지와 일반·고정 주소, 각주, 검색 한 건과 저본 링크를 확인한다. 등록 변경을 되돌릴 때에는 이전 행을 복원한 뒤 같은 검사를 거친다. 정토십요는 아래 기존 절차를 유지한다.

## 다언어 문헌을 추가할 때

아래는 스타트킷을 사용한 기존 공개 규격 2.0.0 계열용이다. 신규 4.0.0은 위의 별도 명령을 쓴다.

공개 확인서의 contract가 가져올 규격을 정한다. 정토십요 권두 1.0.0은 [기존 판독기](../../ol-core/scripts/lib/translation-v1/reader.mjs)로 읽는다. 정토십요의 1.5.0 호환 시험은 [1.5.0 판독기](../../ol-core/scripts/lib/translation-v1/v1.5/reader.mjs)와 [스키마](../../ol-core/scripts/lib/translation-v1/v1.5/bundle.schema.json)를 사용한다. 기존 스타트킷 2.0.0은 [다언어 판독기](../../ol-core/scripts/lib/translation-v1/v2/reader.mjs)와 [스키마](../../ol-core/scripts/lib/translation-v1/v2/bundle.schema.json)로 읽는다. 한 쪽에서 거부된 데이터를 다른 판독기에 다시 넣지 않는다. 개발 규격 1.1.0은 공개 입력으로 사용할 수 없다.

1. 스타트킷 2.1 이상의 발행 명세에 작품 코드 work, 원전 언어 language, 공개 저장소와 편 번호를 고정한다. 작품마다 독립된 공개 묶음 한 개를 관리한다. 한 총서의 여러 작품은 등록 목록의 독립 행으로 추가한다. 자료 순서는 등록 순서와 편 번호로 결정한다.
2. 검토용 자료를 사이트 밖에서 시험한다. 아래 명령은 임시 경로에서 실제 본문·목차 구성 요소를 렌더링하고 두 판의 원문·역문·제목·각주 왕복을 대조한다. 미승인 원고는 등록 목록, 캐시, 검색, 커밋 대상에 넣지 않는다.
3. 발행자 측에서 실제로 확정한 인계판과 공개 승인 대상 해시를 대조한다. 새 발행의 공개 경로는 data/작품코드/편번호 아래다. 동일 전사판과 구절 ID가 일대일로 대응하는 판만 나란히 읽는다. 원전 문자와 좌표를 보존하고 원전의 언어 태그를 화면에 적용한다.
4. 승인 확인서·전사 및 번역 파일·schema/v2/bundle.schema.json의 커밋이 확인되면 아래의 기존 inspect·register·upgrade 경로를 사용한다. 사이트는 저장소의 스키마 바이트도 대조한다. 약어표는 기존 biwoom.abbreviations/v1을 사용한다. 번역판·약어표와 각각의 잠금을 분리한다. 편별 최신연구본을 확인하고 기등록 자료의 고정 주소와 해시를 대조한다.

~~~sh
node ol-core/scripts/check-translation-common.mjs "$PREVIEW/data" --render
python3 -B "$KIT/scripts/check-samnon.py" --root "$SAMNON" --site "$PWD"
~~~

『삼론현의』는 구판의 비공개 연동 시험 사례다. 두 편집본의 D1·D2 위치는 형식 시험에만 사용한다. 이 시험 자료의 동시 공개 기준은 폐기했다. 실등록된 SL13 첫 편의 두 시범판은 총서 3.1.0의 별도 승인 범위에 한정한다.

## 공개한 연구본을 연결하는 순서

이하 1~7절은 기존 형식의 재현과 호환 시험을 위한 기록이다. 8절은 구판과 4.0.0의 공통 파일 경로를 비교한다. 새 문헌은 4.0.0 절의 `publication` 하위 명령을 사용한다.

이 절의 단일 문헌 등록 사례는 『정토십요』 권두 5편 D1·D2다. 삼론현의 신역은 위 총서 절을 따른다. [고정 커밋 680f3a8](https://github.com/biwoom/jungto-studies/commit/680f3a8f2e37daefb58dfdf65ae6c953fdb4a197)과 [최초 잠금 파일](../../ol-core/scripts/lib/translation-v1/front.lock.json)을 보존한다. 첫 발행 당시의 구절별 확인 기준은 [인계문서](jungto-reader-handoff.md)에 있다.

### 1. 저장소가 제공하는 파일 확인

- 사이트 루트에서 실행한다. 의존성은 `npm ci`로 준비한다. 최초 실행이나 등록 목록 변경 후에는 `npm run translation -- ensure`로 기존 등록판부터 준비한다. `npm run dev`와 `npm run build`도 사이트 생성 전에 이 작업을 수행한다.
- 저장소마다 `data/catalog.json` 한 개와 그 목록에 포함된 파일, `releases/발행명.json` 발행 확인서가 필요하다. 확인서에는 프로젝트·발행명·계약 버전·날짜·공개 범위·최신연구본 호환 키·이용 조건·파일별 해시와 묶음 해시가 있어야 한다. `status=approved`와 일치하는 목록만 받는다. 원고의 `mode=candidate`만으로 공개를 판정할 수 없다. 시험 확인서, 개발 자료와 내부 감수 원고는 사용할 수 없다.
- 권두용 [1.0.0 판독기](../../ol-core/scripts/lib/translation-v1/reader.mjs)는 `FRONT/편번호` 구조, 구절 ID, 전사 B, 주기별 D1·D2 공동 제공 등 규격 1.0.0을 요구한다. 1.5.0에서 새 절차의 D4와 R은 기존 시범본과 함께 보존할 수 있다. 사이트는 일대일 번역만 표시한다. 다른 권·장 체계나 합치고 나눈 구절은 생산자와 규격을 먼저 확장하고 검증한다. 임의의 GitHub 문서나 번역 파일을 등록하지 않는다.
- `inspect`는 공개 Git 객체를 임시 폴더에서 읽고 승인 확인서와 일치하는 커밋, 해시, 편별 판 목록, 최신연구본 키를 출력한다. 확인서가 여러 개면 발행명도 지정한다. 등록 목록과 사이트 캐시는 그대로 둔다.

~~~sh
npm run translation -- inspect biwoom/jungto-studies FRONT-C01-p001 680f3a8f2e37daefb58dfdf65ae6c953fdb4a197
~~~

### 2. 새 문헌을 한 번 등록

`content/text/분류/문헌/index.md`에 전체 문헌의 서지와 소개를 작성한다. 기존 문헌은 해당 소개를 재사용한다. `npm run prepare:content` 후 `content-registry.json`에서 해당 공개 문헌 소개의 ID를 찾는다. 판별 역문을 원고 폴더에 복제하지 않는다.

아래 명령의 대문자 변수는 실제 값으로 채운다. `ID`는 영문 소문자로 시작하는 영구 프로젝트명, `REPO`는 `소유자/저장소`, `RELEASE`와 `COMMIT`은 확인한 발행명과 40자리 커밋이다. `WORK_ID`는 소개 ID, `ORDER`는 문헌 내 1~9999 사이의 자료 순서, `PART`는 ‘권두’ 같은 자료 구분명이다. 단일 문헌 규격의 저장소와 프로젝트 ID, 한 문헌의 구분 순서는 중복할 수 없다.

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
5. 사이트 루트에서 `npm run translation -- ensure`를 실행한 뒤 5절의 검사를 진행한다. `check` 결과에서 두 커밋, 분류·항목 수, 편별 약어 수와 최신연구본 키를 확인한다. 첫 권두 발행의 번역 커밋은 `680f3a8f2e37daefb58dfdf65ae6c953fdb4a197`, 약어표 제1판은 `592c294427eb2312faa6eaf096f5b38f1e49eef6`이다. 2026년 12월 15일 개정한 약어표 제3판은 `030f2c369a867a7920cc496aca3799494b821c61`이다. 첫 발행 명세의 원문은 그대로 검증한다. 화면과 검색 설명에는 현행 전편 감수 안내를 적용한다. 7분류 35항목 중 01~05편에 각각 21·28·25·26·27항목을 표시한다.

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
- 개발 서버를 재시작한다. 홈 최근 문헌, 불교문헌 단계 필터, 서지와 자료 목록, 일반 주소, 고정 주소, 각주와 검색을 확인한다. 문헌 서지는 `index.md`에서, 판명·날짜·단계·자료 순서와 출처는 승인된 데이터와 등록 정보에서 가져온다.
- 발행 목록의 `catalog.units[unit].default`와 승인 확인서의 `default`는 기존 규격의 호환 키다. 두 값은 편별로 계산한 최신연구본 키와 같아야 한다. 확인서는 공통 키 한 개 또는 모든 편 ID를 키로 둔 객체를 허용한다. 누락·불일치는 오류다.
- 프로젝트별로 열람판을 지정하지 않는다. `readingPolicy`를 넣은 등록 행은 거부한다. 편별로 주기, 단계(D1~D5 뒤 R), 같은 단계의 발행 번호 순으로 최신연구본을 선택한다. 해당 편의 R1이 승인·발행되면 그 편만 R1을 연다. 고정 주소와 날짜별 특별 발행 구성표의 선택은 바뀌지 않는다. `check`의 `latest`가 편별 최신연구본 키다.
- 공개되지 않은 고정 주소는 404가 된다. 검색과 사이트맵에는 편마다 일반 주소만 싣고, 인용과 보관함에는 실제 읽는 판의 고정 주소를 남긴다. 약어표에 있는 단계만으로 판을 추가하지 않는다.
- 고정 주소 `/text/read/문서토큰/editions/C01/D1/p001/`은 해당 판이 D1의 단계별 최신판일 때 D1을 연다. 같은 단계의 후속판이 나오면 이전판 목록에서 원래 판을 표시한다. ‘판 선택’은 기준판을 바꾸고 ‘두 번역판 → 대조판’은 상대 판만 바꾼다. `?view=compare&compare=versions&against=C01%2FD4%2Fp001#FRONT-02-038`은 D4가 실제로 공개된 후에만 D4를 선택한다. 전사와 구절, 본문 역할이 일치하는 판만 짝을 이룬다. 1.5.0 판의 대조 자료는 선택할 때 불러온다. 선택한 두 판의 차이와 공개 이력이 가리키는 선행판·근거를 구분한다.
- [판독 연결](../../ol-core/src/lib/translation.ts)은 [등록 모듈](../../ol-core/scripts/lib/translation-v1/projects.mjs)과 기존 [수집기](../../ol-core/scripts/lib/translation-v1/front-release.mjs)를 사용한다. `.astro/translation-v1/` 캐시는 원고에 포함하지 않는다. `translation:test`는 임시 Git 저장소에서 공개판 사본으로 검사한다. D3~D5·R1~R2와 정정판 선택 시험은 메모리에서 수행한다. 별도 개발 묶음의 본문 검사는 [규격 문서의 개발 전용 명령](translation-v1.md#개발용-모의-자료-시작하기)으로만 실행한다.

### 6. 판별 편집 소제목을 시험할 때

- 정토십요 권두의 최초 10판은 1.0.0 잠금을 보존한다. 1.5.0 모의 D4·R을 대조할 때에는 그 형식의 승인 확인서와 데이터 목록·스키마 해시, 기존 고정판의 해시를 대조한다. 새 발행을 대상으로 검증한 약어표와 잠금을 준비한다. 약어 출처는 확인서에 수록한 `data/` 아래 파일을 가리켜야 한다. 1.1.0은 발행 전 검증용이다. 판독 실패 시 다른 규격으로 재시도하지 않는다.
- 소제목은 선택한 판의 `translation.jsonl`에 들어 있다. 별도 잠금이나 문헌 원고를 만들지 않는다. 소제목만 바꾼 경우에도 번역 파일과 명세·목록의 무결성을 확인한다. 줄바꿈이 바뀌면 역문과 각주 위치도 다시 대조한다. 원문·구절 ID·초기 D1·D2를 보존한다.
- [기술 안내](translation-v1.md)의 `translation:headings` 검사를 실행한다. 실제 10판 복원 결과와 성시 중각서 모의 6판 결과를 구분한다. 모의 자료·빌드 결과를 공개 등록 목록, 캐시, 검색 색인이나 인용 자료에 추가하지 않는다.

### 7. 사용 모델과 출처를 연결할 때

1. 기존 형식의 모의 D4·R은 공개 가능한 D1 초역과 D2 재검토 모델이 각각 한 건인지 확인한다. 총서 3.1은 판별 `checks.json`과 원고 지문을, 정토십요 1.5는 `checks.models`를 검사한다. 삼론현의 첫 시범판의 사후 발췌는 D1 초역과 D2 독립 선독에 한정한다. 구판의 `runs.jsonl`은 그 판에 해당하는 행만 읽는다. 호출 시각이나 모델을 추정하지 않는다.
2. 『정토십요』 최초 발행 10판에는 [공개 기획안 §2.3](https://github.com/biwoom/jungto-studies/blob/a118fd79e29f7eda30b81291f978dfe05abec46f/docs/학술역경_기획안_v0.6.md#model-history)의 사후 확인 표를 인용한다. `projects.json`의 `modelReference`가 [인용 자료](../../ol-core/scripts/lib/translation-v1/front-models.lock.json) 파일과 SHA-256을 지정한다. 편 번호·주기·단계·공개 번호·판 명세 해시가 모두 일치해야 한다. 새 공개 번호, D3 이후, 타 프로젝트에 이 표기를 이어 붙이지 않는다.
3. ‘감수이력’에서 역할·모델명·작업일·연구책임자 사후 확인일과 근거 링크를 확인한다. 하단 ‘어느 판을 읽고 있는가?’에서는 각 판의 역할·모델명과 같은 근거를 확인한다. ‘판 정보와 출처’의 운영 규칙은 해당 판의 `manifest.rule`을 따른다. 일반 주소의 최신연구본, 고정 주소, 본문·검색·약어표에는 영향을 주지 않는다.
4. [기술 안내](translation-v1.md)의 근거 검사와 빌드 검사를 실시한다. 잠금·대상 판이 다르면 갱신을 멈추고 출처와 판을 대조한다. 기획안만 갱신된 커밋으로 번역판을 재등록하지 않는다. 되돌릴 때는 인용 등록과 인용 파일을 직전 검증 상태로 함께 복구한다.
5. 1.2.0-rc.1과 [1.3.0-rc.1](../../ol-core/scripts/lib/translation-v1/v1.3/reader.mjs) 호환 시안 검증 경로는 정토십요 저장소의 새 승인 확인서가 해당 규격을 직접 지정할 때만 적용된다. 정식 인계 시 해당 규격 채택과 스키마 해시를 발행자와 다시 대조한다. 현행 1.0.0 판과 약어표의 잠금은 유지한다.

### 8. 공통 발행 파일 대조

4.0.0은 `publication/works/<문헌 코드>/`의 목록과 판 파일을 `/translation/standard/v2/<등록 ID>/`에 바이트 그대로 제공한다. 확인서는 원 발행 Git에서 확인한다. 다음 생성 절차는 구판의 [공통 공개 파일 1](translation-v1.md#공통-공개-파일-1)에만 적용한다. 로컬 공개 저장소는 등록한 커밋을 포함한 작업 사본에서 공통 엔진의 `publication_v3/standard.mjs`로 같은 파일을 생성하고 대조한다. `npm run translation:test`로 D4·R 발행과 누락·위변조 거부를 확인한다. `npm run check:built`로 고정 주소 및 일반 주소에서 해당 판의 역문과 주석, 감수 단계와 모델, 판 명세와 검증값 세 링크를 확인한다. 공개 저장소의 표준 파일만 추가한 커밋은 원고 갱신 또는 신규 발행으로 등록하지 않는다.

## 수정 변경사항

### 2026-12-17 — 이전판 목록

단계별 최신판만 리더에서 열고 이전판 주소는 해당 판의 목록 항목으로 연결한다.

### 2026-12-17 — 단계 지정 공개

책임자의 단계 지정 지시로 발행하고 전사판·연구본·검수본의 근거와 태그를 대조하도록 정리했다.

### 2026-12-17 — 중앙 관리와 발행판 대조

중앙 지시, 공개 저장소와 사이트의 승인 범위 및 3자 대조 절차를 구분했다.

### 2026-12-17 — 공통 공개 규격 4.0.0

신규 등록, 후속 발행, 구판 보존, 장애 복구와 운영 적용 범위를 구분했다.

### 2026-12-17 — 삼론현의 첫 편 수정 시범판

삼론현의 001의 D2 두 번째 판은 본문과 함께 제공하는 checks.json을 검증한다. 첫 판의 별도 모델 명세와 고정 주소를 보존한다. GitHub에 수정판을 올린 뒤 사이트에 등록할 때는 승인된 커밋을 따로 지정한다. 판독기 변경만으로 등록판이 바뀌지 않는다.

### 2026-12-16 — 기존 번역 보존과 증분 빌드

기존 번역의 교정·수신·검증과 신역 발행의 경계를 추가했다.

### 2026-12-16 — 공통 공개 파일 1

정토십요와 삼론현의의 공개 파일, 단계별 모델 표시와 원본 대조 절차를 추가했다.

### 2026-12-16 — 삼론학 문헌별 공개판

총서 문헌을 등록하고 따로 갱신하는 절차와 삼론현의 시범판의 허용 범위를 추가했다.

### 2026-12-15 — 권두 감수이력 검수와 신규 발행 검증

발행자 도구와 판독기 기준 커밋을 갱신하고 권두 감수이력과 약어 도움말의 확인 범위, 승인일과 판정 자료의 검증 기준을 명시했다.

### 2026-12-15 — 정토십요 v0.10과 권두 시범본

1.5.0 승인본의 인계, 이설·판정 근거와 단계별 공개 범위, 예외 공개와 고정 주소 보존 기준을 반영했다.

### 2026-12-15 — 연구본 표시와 첫 공개

D2 명칭과 화면 표시를 통일하고 D3 완료 후 동시 공개 요건, 권두 최초 10판 보존 범위, 기존 규격의 호환 키와 1.3.0-rc.1 검증 경로를 기록했다.

### 2026-12-15 — 인간 감수자의 역할과 단계명 정정

D3와 D5의 단계명에 항상 ‘인간’을 표시한다. D1·D2의 감수 전 안내와 D4의 협의 주체를 명시하고 정토십요 권두 약어표 제3판을 연결했다.

### 2026-12-15 — 전편 감수의 주체

단계명과 담당자를 구분하고 단독 표시 기준을 정했다. 정토십요 권두 약어표 제2판을 연결했다.

### 2026-12-14 — 권두 모델명 출처와 운영 규칙

판별 모델 근거의 우선순위, 인용 범위, 두 표시 위치와 호환 시안 검증 절차를 추가했다.

### 2026-12-14 — 다언어 공개 규격 2.0.0

스타트킷 2.1의 작품별 발행 경로, 규격별 판독과 검증, 등록 전 비공개 렌더링을 추가했다.

### 2026-12-14 — 판별 편집 소제목

정토십요의 최신연구본 선택, 특별 발행과 고정판의 보존, 편집 소제목의 개발 검사 절차를 명시했다.

### 2026-12-14 — 프로젝트 약어표와 기본 열람판

프로젝트별 약어 잠금의 등록·교체·복구와 승인 확인서에 따른 당시의 편별 열람판 선택 절차를 추가했다.

### 2026-12-13 — 공통 연동 규칙 제정

기존 규격 안내에서 프로젝트 등록, 갱신, 복구와 검증 절차를 이관했다. 새 프로젝트와 후속 발행판에 공통으로 적용한다.
