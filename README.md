# 일본어 도장 · 日本語道場

한국어가 모국어인 **완전 초보자**가 히라가나부터 JLPT N5까지 순서대로 배우는 앱입니다.

- 기본은 **차근차근 과정**: 19단계, 5~10분짜리 수업 724개(기초 523개 + 드라마 듣기 201개). 첫 화면의 버튼만 누르면 다음에 할 것이 나옵니다. (`js/course.js`가 `data/`의 84일치 내용을 잘게 나눠 만듭니다)
- 몰아서 하고 싶으면 **84일 집중 과정**(#/plan)도 그대로 있습니다. 진도는 서로 이어집니다.

**바로 쓰기 → https://seonhaesoo.github.io/nihongo-dojo/** (폰에서 열고 "홈 화면에 추가"하면 앱처럼 설치됩니다)

- 설치형 웹앱(PWA) — 폰·PC 어디서나, 한 번 열어 두면 오프라인에서도 동작
- 빌드 과정 없음 — 순수 HTML/CSS/JavaScript. 서버도 의존성 0개
- 귀 훈련(#/ear), 배운 말 틀어 놓고 듣기(#/scenes), 6개월 계획(#/movie)
- 학습 기록은 기기의 브라우저(localStorage)에 저장, 백업 파일로 내보내기/불러오기

## 무엇이 들어 있나

| | |
|---|---|
| 글자 | 히라가나·가타카나 220자 — 한국인 기준 발음 팁, 헷갈리는 글자, 획순 애니메이션, 따라 쓰기 |
| 어휘 | 약 860개 — 예문·한자어 대응(學生→학생)·한국인이 틀리기 쉬운 조사 메모 |
| 한자 | N5 한자 104자 — 훈음, 음독/훈독, 한국 한자음 ↔ 일본 음독 대응 요령 |
| 발음 | 발음·표기 규칙 레슨 3개 — 탁음, 요음·촉음·장음·ん, 가타카나 외래어 표기 |
| 문법 | 53개 레슨 — 한국어와 같은 점은 짧게, 다른 점은 확실하게. 레슨마다 확인 퀴즈 8문항 |
| 실전 | 독해 10편, 청해 8편(TTS), 주간 테스트, N5 모의고사 2회 |
| 복습 | 간격 반복(SRS). 잊어버릴 때쯤 다시 보여 줍니다 |
| 연습 | 활용 연습(ます형·て형·ない형…), 자유 퀴즈, 약점 공략 |

전체 커리큘럼은 [docs/학습플랜.md](docs/학습플랜.md)에 있습니다.

## 실행하기

Node.js만 있으면 됩니다.

```bash
node server.js
```

`http://localhost:5173` 을 엽니다. 터미널에 같은 와이파이의 폰에서 접속할 수 있는 주소도 함께 표시됩니다.

## 인터넷에 올리기 (GitHub Pages)

정적 파일뿐이라 저장소를 그대로 GitHub Pages에 올리면 끝입니다.

1. GitHub에 저장소를 만들고 push
2. 저장소 **Settings → Pages → Build and deployment**에서 Source를 `Deploy from a branch`, Branch를 `main` / `/ (root)`로 지정
3. 1~2분 뒤 `https://<계정>.github.io/<저장소>/` 로 접속
4. 폰에서 그 주소를 열고 **홈 화면에 추가**하면 앱처럼 쓸 수 있습니다

## 폴더 구조

```
index.html              앱 셸
css/style.css           디자인 (和紙·墨·朱)
js/
  main.js               부트스트랩·라우터
  store.js              학습 기록 저장소
  srs.js                간격 반복 스케줄러
  data.js               데이터 로딩·색인, Day별 학습 단계
  quiz.js               퀴즈 엔진 (객관식·입력·어순 배열)
  conjugate.js          동사·형용사 활용 엔진
  romaji.js             로마자 → 가나 변환
  tts.js                일본어 음성 (Web Speech API)
  stroke.js             획순 애니메이션·따라 쓰기
  cards.js, ui.js       공용 UI
  views/                화면별 모듈
data/                   학습 콘텐츠 (JSON)
tools/
  syllabus.json         84일 커리큘럼 기준표
  validate.mjs          콘텐츠 검증기
  build-*.mjs           가나·기초 세트·커리큘럼 생성기
docs/
  학습플랜.md            12주 학습 계획
  CONTENT_SPEC.md       콘텐츠 작성 규격
sw.js, manifest.webmanifest   PWA
server.js               로컬 서버
```

## 콘텐츠 고치기·추가하기

모든 학습 내용은 `data/`의 JSON입니다. 규격은 [docs/CONTENT_SPEC.md](docs/CONTENT_SPEC.md)를 따르고, 고친 뒤에는 검증기를 돌립니다.

```bash
node tools/build-index.mjs   # 데이터 파일을 추가·삭제했을 때: 파일 목록(data/index.json) 갱신
node tools/validate.mjs      # 규격 검증
```

후리가나는 `{漢字|かんじ}` 형식으로 적고, 한자에는 예외 없이 읽기를 답니다.

## 라이선스와 출처

- 앱 코드와 학습 콘텐츠: MIT
- 획순 데이터: [KanjiVG](https://kanjivg.tagaini.net/) © Ulrich Apel, CC BY-SA 3.0 (실행 중 CDN에서 불러옵니다)
- 서체: Klee One, Shippori Mincho B1, Zen Kaku Gothic New, Gowun Batang, IBM Plex Sans KR — SIL Open Font License (Google Fonts)


## 중국어 도장 (`zh/`)

주소는 `/zh/`. 일본어 도장의 디자인(`css/style.css`)과 복습 계산(`js/srs.js`), 공용 함수(`js/util.js`)를 같이 쓰고, 기록은 `zhongwen-dojo.v1`에 따로 저장한다.
기초 10단계는 `zh/data.txt`, 드라마 11~18단계는 `zh/drama.txt`에 있다. 드라마 파일에는 `a 제목|상황`(장면)과 `q 물음|정답|오답|오답`(줄거리 문제)이 더 있다. 형식: `#` 단계, `##` 단원, `w` 단어, `p` 문법, `s` 문장. 병음은 글자마다 `-`로 나누고 낱말 사이는 띄운다.

### 드라마 듣기 단계 (12~19단계)

내용은 `data/drama/1~8.txt` 에 있습니다. 형식은 `js/drama.js` 맨 위 설명을 보세요. 고친 뒤 `python -X utf8 tools/check-drama.py` 로 확인합니다.
