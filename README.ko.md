# HGridX

[English](README.md)

HGridX는 브라우저 메모리의 JSON 배열을 div 기반 그리드로 표시하고 조작하는 TypeScript 라이브러리입니다. 정렬과 필터는 메모리의 데이터에 적용하며 서버 조회와 저장은 앱에서 처리합니다.

[![HGridX demo: scrolling 100,000 rows and selecting cells to see count, SUM, and AVG](docs/images/hgridx-demo.gif)](https://hgridx.github.io/hgridx/)

`HGridX`(그리드) · `HGridXStore`(데이터) · `HGridXWidget` 계열(그리드 + 도구 모음·집계)

| 구성 요소 | 역할과 Store 관계 |
| --- | --- |
| `HGridX` | 화면 표시·선택·편집·이벤트를 담당하는 그리드 하나. 전달받은 Store는 Grid 종료 후에도 사용할 수 있습니다. |
| `HGridXStore` | 그리드 데이터와 정렬·필터·변경 행(O/C/U/D)을 관리합니다. Pinia·Redux 등의 앱 상태와 별도로 쓰며 여러 Grid가 공유할 수 있습니다. |
| `HGridXWidget` | 외부 Store에 연결한 그리드에 도구 모음과 하단 집계를 추가합니다. 내부 Grid는 `widget.grid`로 접근합니다. |
| `HGridXPagingWidget` | 로컬 배열이나 loader를 받는 읽기 전용 페이징 위젯입니다. 내부 Store를 소유합니다. |
| `HGridXInfiniteWidget` | 스크롤 시 loader로 다음 묶음을 읽는 읽기 전용 위젯입니다. 내부 Store를 소유합니다. |

- 셀 선택, 키보드 탐색, 클립보드 복사, CSV 내보내기
- 다단 헤더, 열 고정·숨김·크기 조절·순서 변경, 가상 스크롤
- 셀 편집과 변경 행 추적, 테마, 조회용 페이징과 누적 로딩 위젯

[공개 데모 및 가이드](https://hgridx.github.io/hgridx/)

## 설치

```sh
npm install @hgridx/core
```

## 시작하기

**StackBlitz에서 실행하기** · [JavaScript](https://stackblitz.com/fork/github/hgridx/hgridx/tree/main/examples/javascript) · [TypeScript](https://stackblitz.com/fork/github/hgridx/hgridx/tree/main/examples/vanilla) · [React](https://stackblitz.com/fork/github/hgridx/hgridx/tree/main/examples/react) · [Vue](https://stackblitz.com/fork/github/hgridx/hgridx/tree/main/examples/vue)

높이가 지정된 그리드 컨테이너를 만들고 번들러를 통해 모듈을 불러옵니다.

```html
<style>body { font-family: system-ui, sans-serif; }</style>
<div id="grid" style="width: 100%; height: 240px"></div>
<script type="module" src="./main.ts"></script>
```

`main.ts`에서 그리드 데이터를 담는 `HGridXStore`를 만들고 `HGridX`에 전달합니다.

```ts
import {HGridXStore, HGridX} from "@hgridx/core";
import "@hgridx/core/style.css";

const store = new HGridXStore([{name: "Ada", score: 90}, {name: "Grace", score: 95}]);
const grid = new HGridX([{bind: "name"}, {bind: "score"}], store, {language: "en"});
grid.mount(document.querySelector<HTMLElement>("#grid")!);
// 화면을 제거할 때 grid.destroy()를 호출합니다.
// Store를 사용하는 마지막 소비자가 작업을 마치면 store.dispose()를 호출합니다.
```

기본 UI 언어는 영어입니다. 생성 옵션의 `language`에 한국어(`"ko"`), 중국어 간체(`"zh"`), 일본어(`"ja"`)를 지정할 수 있습니다.

[![HGridX 업무용 편집 데모 — 변경 행 표시와 조건부 셀 스타일](docs/images/hgridx-editing.png)](https://hgridx.github.io/hgridx/demo/editing/)

## 로컬에서 데모 실행

전체 데모와 가이드를 직접 실행하려면 GitHub 저장소를 clone하고 데모 서버를 시작합니다.

```sh
git clone https://github.com/hgridx/hgridx.git
cd hgridx
npm ci
npm run dev:site
```

브라우저에서 [http://localhost:5175/](http://localhost:5175/)에 접속합니다.

## 버전 정책

HGridX는 Semantic Versioning을 따르며 공개 API의 호환성이 깨지는 변경은 major 버전에서 제공합니다.

## 지원 브라우저와 제한

Edge·Chrome·Playwright Firefox에서 전체 브라우저 회귀 통과 기록이 있습니다. Firefox에서는 지원하는 회귀 테스트를 모두 통과했으며 Chromium CDP 전용 테스트 3개는 미지원입니다. Playwright WebKit에서는 개별 동작을 검증했습니다. 실제 Safari와 터치 기기 동작은 검증 범위에 포함되지 않았습니다. 접근성은 자동 검사 범위까지 확인했으며 실제 스크린리더 발화 검증은 남아 있습니다.

대용량 행은 내부 스크롤 높이를 제한하고 논리 행 위치에 매핑합니다. 열 가상화를 켜면 브라우저 찾기, 인쇄, 직접 DOM 조회는 렌더링된 본문 셀을 대상으로 합니다.

## 문서

- [사용 안내](docs/usage.md)와 [제품 범위](docs/product-scope.md)
- 편집 진입과 커스텀 편집기는 [셀 편집](docs/cell-editing.md)
- 슬롯·집계와 조회용 페이징은 [Widget](docs/widgets.md), 누적 로딩은 [Infinite Widget](docs/infinite-widget.md)
- 색상과 글꼴 적용은 [테마](docs/theme.md), 지원 스타일 변수는 [CSS 변수](docs/css-variables.md)
- 기본 셀 표시, 사용자 DOM, CSV에 관한 주의사항은 [안전한 데이터 표시와 내보내기](docs/usage.md#안전한-데이터-표시와-내보내기)

## 라이선스와 기여

HGridX는 [MIT 라이선스](LICENSE)로 제공됩니다. 버그 제보와 기능 제안 방법은 [기여 안내](https://github.com/hgridx/hgridx/blob/main/CONTRIBUTING.md)를 참고해 주세요.
