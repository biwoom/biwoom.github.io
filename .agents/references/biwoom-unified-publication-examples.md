# 다언어 공개판 등록 예시와 인수 시험표

부록 v1.4 · 2026-12-18 · 비움역경시스템 및 [비움사이트](https://biwoom.github.io/) · [설계안으로 돌아가기](biwoom-unified-publication-design.md)

> 아래 `publication` 명령과 `4.0.0` 필드는 [검증을 마친 구현](publication-v4-verification.md)을 따른다. `example/` 저장소, 문헌 코드, 편 키, 정렬값과 판은 시험용이다. 두 문헌의 기존 소개 ID와 주소는 실제 값이다. JSON은 구조를 설명하는 발췌이며 발행 승인, 실제 원문, 완성된 입력 파일로 사용하지 않는다.

운영 명령은 실제 승인된 `biwoom/` 저장소를 사용한다. 아래 `example/` 표기는 구조 설명 전용이다. 재현 가능한 모의 등록은 [격리 절차](translation-v1.md#모의-전환-재현)에서 `simulation` 확인서와 임시 Git을 쓴다. 중앙의 자료 처리 허용이나 시험 성공을 `approved`로 바꾸지 않는다. [3자 대조 기록](publication-alignment.md)

## 이전판 목록 · 2026-12-17

공개판을 만들 때 문헌별 이전판 목록도 생성한다. 판 선택에는 비움의 단계별 최신판 링크만 둔다. 이전판 고정 주소와 구절·각주 링크는 상단 ‘이전판 목록’의 해당 판으로 이동한다. 이전판 본문과 각주는 GitHub 고정 커밋에서 제공하며 리더 본문은 생성하지 않는다. [등록 절차](biwoom-translation-integration-manual.md#이전판-목록과-고정-주소)를 따른다. D2 p004 정정 시 D2 p003을 목록으로 옮긴다. D3를 처음 추가할 때에는 D2의 현행판도 계속 연다. R2 공개 후 R1 링크와 구절·각주 링크가 R1 행에 도착하는지 확인한다.

## 1. 운영자가 보는 변경

### 1.1. 새 불전문학 문헌의 소개

기존 분류 안에 처음 들어오는 문헌의 예다. 제목 외의 상세 서지와 판본 차이는 본문에 작성한다. 목차·발행 단계·편수는 등록 자료에서 만든다.

```markdown
---
libraryKind: literature
originalTitle: Example text
originalTitleLang: en
bibliography: 저자 · 저본의 판본 정보 · 구성
description: 이 책의 내용과 번역에 사용한 저본을 소개합니다.
---

# 문헌 제목

## 서지정보

저자와 편찬 배경, 저본과 참조본의 관계, 이용 조건을 설명한다.
```

기존 마하붓다왐사와 담마빠다이야기는 새 소개나 새 ID를 만들지 않는다. 공통 이행 때 `libraryKind: literature`만 기존 소개에 반영하고 기존 주소·최초 날짜를 유지한다. 이미 반영했다면 후속 등록에는 소개 변경이 필요 없다.

### 1.2. 프로젝트를 처음 등록하는 예

사이트에서 기존 문헌에 새 발행 계열을 등록하는 가상 명령이다. 새 문헌일 때만 먼저 `npm run prepare:content`를 실행해 소개 ID를 발행자와 맞춘다. `COMMIT`은 확인한 공개 Git 전체 커밋이다. 실제 값이 없으면 실행을 거부한다.

```sh
# 사전 검사는 등록 목록을 쓰지 않는다.
npm run translation -- publication inspect \
  --repo example/buddha-chronicle --work MBV --commit "$COMMIT" \
  --work-id story-79331fa2225569

# 검증한 커밋으로 한 번만 등록한다.
npm run translation -- publication register \
  --id mbv-ko --repo example/buddha-chronicle --work MBV \
  --commit "$COMMIT" --work-id story-79331fa2225569 \
  --order 12 --part 신역
```

후속 편에서는 `publication updates --id mbv-ko`로 추가·변경·누락을 보고, `publication upgrade --id mbv-ko --commit "$COMMIT"`으로 같은 행의 잠금만 바꾼다. 갱신 명령은 별도 인자로 저장소·문헌·편 ID를 변경할 수 없다. GitHub 전송은 등록 명령과 분리한다.

### 1.3. 등록기가 만드는 두 행의 예

```json
[
  {
    "id": "mbv-ko",
    "workId": "story-79331fa2225569",
    "part": "신역",
    "order": 12,
    "origins": {"v01a-ch01/C01/R1/p001": "<최초 확인 커밋>"},
    "lock": {
      "contract": "4.0.0",
      "project": "example/buddha-chronicle",
      "work": "MBV",
      "commit": "<40자리 Git 커밋>",
      "release": "MBV-release-001",
      "collection_sha256": "<루트 목록 지문>",
      "receipt_sha256": "<문헌 확인서 지문>",
      "catalog_sha256": "<문헌 목록 지문>",
      "package_sha256": "<파일 목록 지문>"
    }
  },
  {
    "id": "dhpa-ko",
    "workId": "story-0c9c534969dce6",
    "part": "신역",
    "order": 27,
    "origins": {"v05-s01/C01/R1/p001": "<최초 확인 커밋>"},
    "lock": {
      "contract": "4.0.0",
      "project": "example/dhammapada-stories",
      "work": "DHPA",
      "commit": "<40자리 Git 커밋>",
      "release": "DHPA-release-001",
      "collection_sha256": "<루트 목록 지문>",
      "receipt_sha256": "<문헌 확인서 지문>",
      "catalog_sha256": "<문헌 목록 지문>",
      "package_sha256": "<파일 목록 지문>"
    }
  }
]
```

실제 문헌 목록에서 기존 자료의 순서를 먼저 확인한다. 두 문헌을 한 저장소에 두는 경우에는 같은 `project` 아래 문헌 코드를 달리하여 등록한다. 같은 Git 커밋을 가리켜도 문헌별 승인과 잠금은 독립적이다. 신규 등록은 자동으로 기존 행 뒤에 덧붙인다. 이 예시로 현재 등록 목록 전체를 교체하면 안 된다.

## 2. 발행자가 준비하는 자료

### 2.1. 한 저장소에서 한 문헌을 선택하는 예

루트 목록의 예다. 문헌별로 승인 확인서를 선택하며, 선택하지 않은 문헌을 함께 등록하지 않는다.

```json
{
  "format": "biwoom.publication",
  "contract": "4.0.0",
  "repository": "example/buddha-chronicle",
  "works": {
    "MBV": {
      "workId": "story-79331fa2225569",
      "release": "MBV-release-001",
      "receipt_sha256": "<문헌 확인서 지문>"
    }
  }
}
```

모의 발행 확인서의 필드 예다. `approved`는 실제 승인과 일치할 때만 기록한다. 아래 자리표시자를 포함한 자료는 반드시 검증에서 거부되어야 한다.

```json
{
  "format": "biwoom.publication",
  "contract": "4.0.0",
  "repository": "example/buddha-chronicle",
  "work": "MBV",
  "workId": "story-79331fa2225569",
  "release": "MBV-release-001",
  "status": "simulation",
  "approvedOn": "<승인일>",
  "publishedOn": "<발행일>",
  "previousReceipt": null,
  "catalog_sha256": "<문헌 목록 지문>",
  "added": [
    {"unit": "v01a-ch01", "key": "C01/R1/p001", "manifest_sha256": "<판 명세 지문>"}
  ]
}
```

직전 발행이 있다면 `previousReceipt`는 직전 발행명과 확인서 지문을 담는다. `added`는 실제 목록 차집합과 정확히 같아야 한다. 승인일은 새 대상의 마감일 이후 또는 같은 날, 발행일은 승인일 이후 또는 같은 날이어야 한다. 기존 판의 발행일은 고정한다.

### 2.2. 미얀마본 문헌 목록과 편의 위치

아래는 문헌 목록의 일부다. `part`는 사이트의 ‘신역’ 아래 원서 목차를 가리킨다. `v01a-ch01`은 한 번 발급한 뒤 재배열해도 다시 만들지 않는다.

```json
{
  "work": "MBV",
  "workId": "story-79331fa2225569",
  "targetLang": "ko",
  "sources": [
    {
      "id": "my-main", "role": "base", "lang": "my-Mymr",
      "title": "미얀마어 저본", "edition": "<판본 ID>", "exposure": "locator-only",
      "rights": {"notice": "위치 정보만 공개", "display": true, "download": true, "search": false}
    },
    {
      "id": "en-ref", "role": "reference", "lang": "en",
      "title": "영어 대조본", "edition": "<참조판 ID>", "exposure": "bibliography-only",
      "rights": {"notice": "서지만 공개", "display": true, "download": true, "search": false}
    }
  ],
  "parts": [{"id": "v01a", "label": "제1권 제1책", "order": 1}],
  "units": [
    {
      "unit": "v01a-ch01", "part": "v01a", "label": "제1장", "order": 1,
      "editions": [
        {
          "key": "C01/R1/p001",
          "manifest": "editions/v01a-ch01/C01/R1/p001/manifest.json",
          "bytes": "<양의 정수>", "sha256": "<판 명세 지문>"
        }
      ]
    }
  ]
}
```

다음은 해당 편의 출전 표시다. 위치만 허용된 저본에서 `original` 본문이나 PDF 주소를 임의로 만들지 않는다. 인용 게송은 실제 표기 문자에 맞춰 구간 언어를 별도로 부여한다.

```json
{
  "type": "print-pdf",
  "sourceId": "my-main",
  "label": "제1권 제1책 · 인쇄 1–2쪽 · PDF 1책 32–33쪽",
  "volume": 1, "volumePart": 1, "printedPages": [1, 2],
  "pdfBook": 1, "pdfPages": [32, 33]
}
```

### 2.3. 빨리어 주석서의 품과 편

다음 예의 `xmlAnchor`와 `verseNumbers`는 합성 시험값이다. 실제 발행 때에는 고정한 XML 판본과 작업실에서 확인된 의미 ID 및 게송 범위를 대조한다.

```json
{
  "work": "DHPA",
  "workId": "story-0c9c534969dce6",
  "targetLang": "ko",
  "sources": [
    {
      "id": "cscd", "role": "base", "lang": "pi-Latn",
      "title": "CSCD 빨리어 로마자판", "edition": "<XML 판본 ID>", "exposure": "locator-only",
      "rights": {"notice": "위치 정보만 공개", "display": true, "download": true, "search": false}
    }
  ],
  "parts": [{"id": "vagga05", "label": "제5품", "order": 5}],
  "units": [
    {
      "unit": "v05-s01", "label": "05-01", "part": "vagga05", "order": 1,
      "editions": [
        {
          "key": "C01/R1/p001",
          "manifest": "editions/v05-s01/C01/R1/p001/manifest.json",
          "bytes": "<양의 정수>", "sha256": "<판 명세 지문>"
        }
      ]
    }
  ]
}
```

```json
{
  "type": "xml",
  "sourceId": "cscd",
  "label": "제5품 제1편 · 시험 기준점",
  "xmlFile": "s0502a.att.xml",
  "xmlAnchor": "fixture-05-01",
  "semanticIds": ["sample-s1", "sample-s2"],
  "verseNumbers": [101, 102]
}
```

### 2.4. 각주와 판 지문의 최소 시험

역문은 합성문이다. 한 역문 블록의 텍스트는 해당 `runs`를 순서대로 붙인 문자열이다. 붙임점은 각주 번호를 삽입하기 전의 전체 문자열을 사용한다.

```json
{
  "blocks": [
    {"id": "t1", "role": "prose", "title": "첫 구절", "locator": {"sourceId":"my-main","type":"line","label":"첫 행"}, "runs": [{"lang": "ko", "text": "가르침을 읽습니다."}]}
  ],
  "notes": [
    {
      "id": "n1", "kind": "translation", "body": "시험용 역주",
      "points": [
        {
          "target": "t1", "start": 0, "end": 3, "anchor": "가르침", "order": 1,
          "text_sha256": "7a7dc713ff7260ce59226d16d60f7049cbac9ee5a9b1ceeb3bad04f71e45f4b8"
        }
      ]
    }
  ]
}
```

1. `edition.json`을 확정하고 SHA-256을 `checks.json`의 역문 지문에 기록한다. `manifest.json`은 두 파일과 선택 파일의 지문·바이트 수를 기록한다. 명세 지문은 문헌 목록이 보관한다. 명세에 자기 지문을 쓰지 않는다.
2. `package_sha256`의 입력은 현재 문헌의 `catalog.json`과 이 목록에서 도달하는 모든 명세·본문·감수·선택 파일의 중복 없는 목록이다. 각 경로는 문헌 폴더 기준 ASCII 상대 경로로 고정한다. 경로의 바이트 순으로 정렬한 뒤 각 행을 `경로 + TAB + 10진수 바이트 수 + TAB + SHA-256 소문자 64자리 + LF`로 만들어 이어 붙인 바이트의 SHA-256을 쓴다. 승인 확인서와 루트 목록은 별도 지문으로 검증한다.
3. 경로 이탈, 빈 구성요소, 역슬래시, 제어 문자, 링크 파일, 대소문자 충돌, 중복 JSON 키, 중복 ID, 유효하지 않은 UTF-8과 허용하지 않은 필드는 거부한다. 파일당 16 MiB, 선택한 문헌의 수신 자료 전체는 512 MiB 이하다.
4. 공개 역할이나 원문 공개 범위가 바뀔 때는 원래 판의 파일을 덮어쓰지 않는다. 승인된 새 판으로 추가하고 기존 인용 주소, 명세와 날짜를 다시 대조한다.

## 3. 등록 검사와 인수 시험표

모든 실패 시험은 임시 디렉터리의 합성 자료로 수행한다. 각 시험은 입력, 예상 결과, 실제 결과, 생성 파일 지문, 사용한 엔진·사이트 버전, 실패 원인을 기록한다. 시험 묶음은 실제 승인 자료로 전환하지 않는다.

| 번호 | 시험 입력과 조작 | 합격 기준 |
|---|---|---|
| A01 | 새 불전문학 소개 + 한 행 등록 | 문학 탭·문헌정보·검색이 작동한다. 첫 방문에 학술 보기로 열리고 초기화 전후에 좌우 패널이 그대로 유지된다. 사이트의 수정 대상은 소개, 자동 생성된 주소 대장, 등록 목록뿐이다. |
| A02 | 기존 `story-` 소개 두 개에 각각 신규 계열 등록 | 기존 239편과 374편의 ID와 주소, 각주·태그가 그대로다. 동일 문헌이 이중으로 집계되지 않는다. |
| A03 | 단일·다문헌 저장소, 같은 커밋의 서로 다른 문헌 | 같은 규격으로 받는다. 한 문헌만 선택하거나 갱신해도 다른 문헌의 잠금이 변하지 않는다. 미등록 문헌은 0건 노출된다. |
| A04 | 새로운 언어, 문자 혼합, 우횡서, 소자·운문·각주, 결합문자 | 언어와 방향을 올바르게 상속하고 각주 번호와 원위치가 일치한다. 미지원 선택 기능은 설명문으로 대체된다. |
| A05 | PDF 면수와 인쇄 면수 불일치, 한 권의 두 책, 빨리어 인용 | 책별 판본과 좌표가 구별되고 PDF·제한 원문은 HTML·JSON·색인에 없다. |
| A06 | 서문·맺음말, 품·편, 복수 게송, 1대다 분할 및 매칭 없는 기존 편 | 표시번호와 ID가 분리된다. 검증된 범위 링크만 노출하고 자동 대조를 막는다. |
| A07 | D0·D1·D2·D3·D4·D5 단독 공개 → R1 → 다음 주기의 지정판 | 현재 편에만 최신연구본이 바뀐다. 검색은 일반 주소 한 건이다. 이전 판 URL·각주·경고·발행일이 유지된다. |
| A08 | 시범판 번호 복제, 판본 태그 누락·불일치, D3 준비만으로 D3 발행, 승인일 역전, 미완료 감수, 필수 모델 근거 누락 | 신규 등록이 거부된다. 기준선 11판과 별도 승인된 삼론현의 p002만 이전 규칙대로 읽힌다. |
| A09 | 명세 지문 오류, 기존 판 삭제, 승인 확인서 누락, 다른 문헌 ID, 승인하지 않은 저장소 변경 | 등록 파일과 기존 정상 캐시의 지문이 그대로다. 해당 경로·편·판을 포함한 오류 보고가 남는다. |
| A10 | 원문·역문 ID 충돌, 끊긴 각주, 위 예에서 `end`만 4로 변경, 잘못된 언어 태그 | 어느 파일의 어떤 참조가 잘못됐는지 보고하고 발행을 중단한다. |
| A11 | 정토십요 10판과 삼론현의 1판을 유지하며 새 계열로 승계 | 기존 일반 6개·고정 11개 주소, 공통 공개 파일 35개와 최초 연결 정보가 유지된다. 새 공통 파일은 버전별로 구분한다. |
| A12 | 목차·권리·공용 서체·출처 커밋을 각각 한 번씩 변경 | 영향을 받는 리더와 파생 자료가 모두 갱신된다. 변경 대상 이외의 리더를 재사용한다. |
| A13 | 전체 빌드와 반복 빌드, 제목·목차가 그대로인 한 편 교정 | 동일 입력에서 대상 리더 재생성 0건. 단일 교정에서는 종속 페이지 외 재생성 0건. 전체 결과와 증분 결과가 일치한다. |
| A14 | 파생 캐시 손상, 원본 손상, 원격 연결 차단, 직전 등록 복원 | 파생 캐시만 자동 재생성한다. 원본 손상 시 배포를 중단한다. 검증 원본이 있는 오프라인 환경에서 복원 후 주소를 검증한다. |
| A15 | 제한 자료를 숨김 필드·선택 자산·색인에 포함하거나 승인 없이 비공개 소개에 등록 | 발행과 배포를 차단한다. 원격 공개 파일 목록, HTML, 검색, 공통 다운로드, 사이트맵에 제한 자료가 없다. |
| A16 | 새 필수 기능·알 수 없는 주 규격, 이전 규격으로 재해석 시도 | 명시적 미지원 오류를 내고 종료한다. 기존 정상 배포를 유지한다. |

### 검사 순서

합성 입력은 [재현 절차](translation-v1.md)에 따라 격리한다. 아래는 **현행 사이트에서 쓰는 검증 명령**이다. 합성 자료에 대한 엔진·사이트 양쪽 검사 후 실제 승인본을 대상으로 실행한다.

```sh
npm run archive -- ensure
npm run translation -- ensure
npm run translation -- check
npm run translation:test
npm run check:content:fixtures
npm run typecheck
npm run build:full
# 첫 실행의 HTML·구절·색인·주소·파일 지문과 소요 시간을 별도 경로에 보존한다.
npm run build
npm run check:built
# 주소 대장이 바뀌었으면 소개와 함께 커밋한 뒤 검사한다.
npm run check:registry
```

생성 파일과 링크 검사를 기본으로 한다. 실제 서체·줄바꿈·방향·모바일 화면은 운영자가 확인하거나 별도 요청한 경우에만 브라우저에서 확인한다. 공개 승인, 저장소 전송과 실제 배포 확인은 별개로 기록한다.

## 수정 변경사항

### 2026-12-18 — 리더 첫 화면

경론과 불전문학의 기본 보기를 학술로 통일하고, 첫 화면을 그리기 전에 링크와 문헌별 저장 설정을 반영한다.

### 2026-12-17 — 이전판 목록

단계별 최신판만 리더에서 열고 이전판 주소는 해당 판의 목록 항목으로 연결한다.

### 2026-12-17 — 단계 지정 공개

책임자의 단계 지정 지시로 발행하고 전사판·연구본·검수본의 근거와 태그를 대조하도록 정리했다.

### 2026-12-17 — 중앙 관리와 발행판 대조

중앙 지시, 공개 저장소와 사이트의 승인 범위 및 3자 대조 절차를 구분했다.

### 2026-12-17 — 공통 공개 규격 4.0.0

출전 커밋과 권리 필드, 수신 크기 제한과 재현 절차를 반영했다.

- 2026-12-17 · 등록 예시, 문헌별 입력과 각주 시험값, 지문 계산 방법, 인수 시험 16건을 설계했다.
