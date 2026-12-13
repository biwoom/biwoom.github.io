# 비움 리더기 역경 데이터 연동

규격 1.0.0 · 2026-12-13 · BIWOOM Astro / ol-core · [기존 사이트](https://biwoom.github.io/). 권두 5편 D1·D2를 [공개 커밋 680f3a8](https://github.com/biwoom/jungto-studies/commit/680f3a8f2e37daefb58dfdf65ae6c953fdb4a197)에서 재수집하고 검증했다. 리더기 화면은 아직 연결하지 않았다.

**[『정토십요』 리더기 기능·디자인 개편 인계문서](jungto-reader-handoff.md)**에서 첫 실행과 화면 구현 순서, 편별 검증 구절을 확인한다.

## 권두 5편 실제 발행 자료

서버 전용 [수집기](../../ol-core/scripts/lib/translation-v1/front-release.mjs)는 FRONT-C01-p001에 한정한다. 기존 캐시는 사이트 루트에서 `node ol-core/scripts/lib/translation-v1/front-release.mjs check`로 확인한다. 캐시가 없으면 아래의 `sync`를 먼저 실행한다.

아래 후보 검사는 번역프로젝트의 로컬 발행 전 검토용이다. `CANDIDATE`는 심사할 묶음의 `package` 디렉터리다. 이 검사는 캐시와 공개 경로에 쓰지 않는다.

~~~sh
node ol-core/scripts/lib/translation-v1/front-release.mjs check-candidate "$CANDIDATE/data"
~~~

승인된 biwoom/jungto-studies 커밋을 고정할 때만 같은 디렉터리에 front.lock.json을 둔다. project, release, commit(전체 40자리), receipt_sha256, package_sha256, catalog_sha256이 필요하다. 전송 전에 check-git 명령으로 분리된 Git 저장소를 점검한다. sync는 GitHub에서 해당 커밋을 다시 받고 확인서 해시와 자료 목록을 검증한 후 커밋별 캐시에 둔다. check는 네트워크 없이 같은 조건을 재검사한다. 누락 시 작업 폴더나 최신 main으로 대체하지 않는다.

~~~sh
node ol-core/scripts/lib/translation-v1/front-release.mjs check-git "$BARE_REPO" "$PIN"
node ol-core/scripts/lib/translation-v1/front-release.mjs sync
node ol-core/scripts/lib/translation-v1/front-release.mjs check
~~~

서버에서 loadPublished()로 검증한 뒤 readerDocument(library, '02', 'C01/D2/p001')를 호출한다. paragraphs는 중복 원서주가 없는 독서용, source는 원서주를 포함한 전체 전사다. toc와 comparison, glossary, variants는 해당 편을 기준으로 사용한다. 현재 판의 참조 주석은 paragraphs 각 항목의 notes에 있고 전체 주석은 library.get(unit, key).notes에 있다. comparison.notes는 상대 판의 주석이다. usesVersion은 D2로 고정한다. 측정한 변경 건수는 역문 문자열 비교이며 번역의 오류율은 아니다.

캐시는 .astro/translation-v1/ 아래에 둔다. 콘텐츠·검색·사이트맵·dist에 복사하지 않는다. 복원할 때에는 마지막 정상 커밋의 잠금 파일을 복구하고 sync와 check를 다시 실행한다. 최초 발행 이전 상태로 돌아갈 때는 사이트 연동을 해제한다. 최초 발행 이후의 판 구성은 별도 검증기를 추가한 다음 수용한다.

## 개발용 모의 자료 시작하기

사이트 루트에서 다음 명령을 실행한다. 상대 경로는 사이트 루트 기준이다. 외부 번역 프로젝트를 다른 경로에 두었으면 `publication`의 절대경로를 지정한다.

~~~sh
PUB="../biwoom-translation/정토종문헌번역및연구/publication"
node ol-core/scripts/check-translation-v1.mjs "$PUB"
node ol-core/scripts/check-translation-v1.mjs "$PUB" 02 C01/D5/p001 FRONT-02-038
node ol-core/scripts/check-translation-v1.mjs "$PUB" 04 C01/D4/p001 FRONT-04-003
~~~

[서버 판독기](../../ol-core/scripts/lib/translation-v1/reader.mjs)와 [JSON Schema](../../ol-core/scripts/lib/translation-v1/bundle.schema.json)는 번역프로젝트 `publication/contract/v1/`의 동일 사본이다. [검사 명령](../../ol-core/scripts/check-translation-v1.mjs)은 양쪽 규격과 검증 코드의 바이트를 대조한다. 사본이 다르면 배포를 진행하지 말고 정본에서 버전과 함께 갱신한다. 사이트에 이미 설치된 Ajv 8을 사용한다.

## 리더기에 연결할 때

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

- 2026-12-13　실제 발행·재수집 결과와 [사이트 개편 인계문서](jungto-reader-handoff.md)를 연결하고 판별 주석 경로를 명시했다.

- 2026-12-13　권두 C01 공동 발행 후보 점검, Git 커밋별 수집과 리더기 데이터 가공 절차를 기록했다.

- 2026-12-13　권두 5편의 로컬 D1–R1 검증과 단일 구절 열람 명령을 추가했다. 실제 발행과 리더기 화면 변경은 별도 작업이다.
