# Widget 구성·슬롯·로컬 페이징

[English](en/widgets.md)

Widget 계열은 Grid를 도구 모음과 하단 집계가 있는 화면으로 조합한다. 세 종류 모두 `widget.grid`로 내부 Grid에 접근하며 `toolbar`·`footer`로 해당 영역을 숨길 수 있다.

| Widget | 전달하는 데이터 | Store 소유권 |
| --- | --- | --- |
| `HGridXWidget` | 호출자가 만든 `HGridXStore` | 호출자가 관리하며 Widget 종료 후에도 사용할 수 있다. |
| `HGridXPagingWidget` | 로컬 행 배열 또는 페이지 loader | Widget이 읽기 전용 페이지 Store를 소유하고 종료 시 정리한다. |
| `HGridXInfiniteWidget` | 다음 묶음을 가져오는 loader | Widget이 읽기 전용 누적 Store를 소유하고 종료 시 정리한다. |

## 최소 사용 예제

```ts
import {HGridXStore, HGridXWidget, HGridXPagingWidget} from '@hgridx/core';
import '@hgridx/core/style.css';
const rows = [{name: 'Ada', amount: 10}, {name: 'Grace', amount: -2}];
const columns = [{bind: 'name', width: 180}, {bind: 'amount', width: 140}];
const store = new HGridXStore(rows, {amount: 'number'});
const toolbar = document.createElement('div');
const title = document.createElement('strong');
title.textContent = '조회 결과';
const select = document.createElement('button');
select.type = 'button';
select.textContent = '첫 행 선택';
toolbar.append(title, ' ', select);
const widget = new HGridXWidget(columns, store, {slots: {topLeft: toolbar}});
select.addEventListener('click', () => widget.grid.selectRange(0, 0, 0, 1));
const host = document.querySelector<HTMLElement>('#grid')!;
host.style.height = '360px'; // 상단·본문·하단을 합한 전체 높이
widget.mount(host);
widget.setFilterOpen(true);
widget.grid.selectCell(0, 1);
widget.redraw(); // 이벤트 중지 등으로 자동 관찰하지 못한 변경 반영
widget.destroy();
store.dispose(); // 외부 Store 종료는 호출 앱 책임

const paging = new HGridXPagingWidget(columns, rows, {pageSize: 50, pageSizeOptions: [20, 50, 100]});
const pageHost = document.querySelector<HTMLElement>('#paging')!;
pageHost.style.height = '360px';
paging.mount(pageHost);
paging.setPage(2); // 1-based, 범위로 제한
paging.setPageSize(100); // 1페이지로 이동
paging.setData(rows); // 1페이지로 이동
paging.destroy(); // 내부 Store도 종료
```

## 공통 옵션

| 옵션 | 기본값·의미 |
| --- | --- |
| gridOptions | Core HGridXOptions 전달 |
| toolbar | `true`. `false`면 필터, CSV, `slots.topLeft`를 포함한 상단 영역을 만들지 않음 |
| footer | `true`. `false`면 집계 계산을 건너뛰고 `slots.bottomRight`를 포함한 하단 영역을 만들지 않음 |
| filterButton | true; Grid 바로 위 오른쪽 토글. 최초 닫힘 |
| csvButton | true. Grid 바로 위 오른쪽에서 현재 Grid 데이터를 다운로드. false로 숨김 |
| csvFilename | `string \| (() => string)`. 기본값은 `hgridx.csv` |
| summary | 기본값은 total/count/sum/avg 전체. false 또는 []로 숨김. 전체 행(`total`)은 첫 번째에 놓고 선택 집계 항목은 지정 순서를 유지한다. 중복 항목은 초기화 시 TypeError로 거부 |
| fractionDigits | 2; 0~20 정수. SUM 최대 소수 자릿수, AVG는 min(값, 2) |
| slots | detached HTMLElement인 topLeft/bottomRight |

제목과 사용자 정의 버튼은 `slots.topLeft`에 전달하는 요소 안에 배치한다. 슬롯 버튼의 이벤트는 앱에서 등록하며, Store 이벤트를 중지한 상태에서 변경을 화면에 반영하려면 `widget.redraw()`를 호출한다. HGridXWidgetSummary와 HGridXWidgetHandle도 export한다. grid 참조는 readonly이며 Core mount/destroy는 Widget이 소유한다. 필터 버튼을 숨겨도 setFilterOpen와 Core API는 사용할 수 있다.

Widget 옵션은 최상위에, Grid 옵션은 `gridOptions`에 전달한다. 생성 시 값이 `undefined`가 아닌 알 수 없는 키나 현재 Widget 종류에서 지원하지 않는 키는 `TypeError`가 발생한다.

상단이나 하단에 표시할 요소가 없으면 해당 영역을 만들지 않는다. `toolbar: false`와 `footer: false`를 사용하면 해당 영역의 하위 옵션을 지정했어도 영역을 만들지 않는다. 하위 옵션의 값 검사와 슬롯의 mount 검사는 동일하게 적용한다. 숨긴 슬롯은 DOM에 연결하지 않는다. Paging 이동 UI와 Infinite 로딩 UI는 두 영역 설정과 관계없이 동작한다.

host 높이에서 상단·하단을 제외한 높이를 본문에 배분한다. 좁은 폭에서는 슬롯과 필터가 줄바꿈한다. 하단 집계는 한 줄 높이를 유지하며 폭이 부족하면 가로로 스크롤할 수 있다. 콘텐츠가 전체 host 높이보다 크면 host 높이를 늘려야 한다. CSS는 Widget 영역으로 한정하고 Core 기본 스크롤 체이닝은 유지한다.

필터 버튼과 하단 집계는 `gridOptions.theme`과 `widget.grid.setTheme()`으로 지정한 Grid 팔레트를 공유한다. 기본 팔레트는 blue이며 공개 CSS 변수로 색상을 재정의할 수 있다. 필터 버튼이 있는 상단 영역과 하단 집계 바는 각각 Grid와 2px 간격을 둔다.

선택한 셀이 있으면 하단 왼쪽에서 전체 행(`total`)와 선택 집계를 세로선으로 구분한다. 선택 집계는 옅은 테마 배경에 묶인다. 하단 오른쪽은 `slots.bottomRight`에 전달한 사용자 요소의 자리다.

CSV 버튼을 누르면 버튼 바로 아래에 현재 Grid 언어로 확인 창이 열린다. 확인을 누르면 `grid.exportCsv()`의 기본 설정으로 현재 정렬·필터와 표시 열 순서를 반영한 파일을 다운로드한다. 페이징 Widget은 현재 페이지, Infinite Widget은 이미 로드한 데이터의 현재 조회 결과를 내보낸다.

`csvFilename: "orders.csv"`처럼 확장자를 포함해 이름을 전달하거나 `csvFilename: () => "orders-" + selectedDate + ".csv"`처럼 다운로드를 확인할 때 이름을 계산할 수 있다. 이름의 앞뒤 공백을 제거하고, 비어 있거나 옵션을 생략하면 `hgridx.csv`를 사용한다. 함수가 예외를 던지거나 문자열 이외의 값을 반환하면 CSV 실패 메시지를 표시한다.

그리드 본문 끝에서 상위 영역으로 스크롤을 이어가려면 `gridOptions: {allowScrollChaining: true}`를 전달한다. 기본값은 `false`이며 [공개 CSS 변수](css-variables.md) `--hgx-overscroll-behavior`가 우선한다.

## 집계

| Widget | 전체 행(`total`) |
| --- | --- |
| 기본 Widget | 정렬·필터가 반영된 Store의 현재 표시 행 수 |
| 로컬 Paging | 모든 페이지에 걸친 원본 행 수 |
| 원격 Paging | loader가 반환한 전체 행 수. 첫 성공 전에는 — |
| Infinite | loader가 알려 준 전체 행 수. 알 수 없으면 — |

선택 셀(`count`)은 문자·빈 값을 포함한 모든 선택 셀 수다. SUM/AVG는 유한한 number만 계산하며 숫자 문자열·boolean·날짜 문자열·null·undefined·NaN·Infinity는 제외한다. 0과 음수는 포함한다. 숫자가 없거나 합계가 유한하지 않으면 SUM/AVG는 —다. AVG는 최대 2자리로 반올림하고 불필요한 끝의 0을 생략한다. 요청의 AVG 최대 2자리 규칙을 우선하며 fractionDigits로 더 낮은 정밀도를 지정할 수 있다. 원본 값을 바꾸지 않는다.

getSelectedCells→getColumnBind→Store.getValue로 화면 밖의 선택까지 계산한다. 선택·Store 변경·편집 종료·Header/열 변경을 관찰하고 frame 단위로 합친다. `total`만 표시하면 cellSelectionChange handler도 등록하지 않고 선택 목록도 조회하지 않는다. `count`만 표시하면 값은 조회하지 않는다.

목록 생성과 집계는 선택 셀 수 N에 비례한 시간·메모리가 필요하다. N개의 좌표 쌍을 물질화하며 Core 선택 이벤트도 별도 snapshot을 만들 수 있다. 상수 시간·무제한 선택 집계는 보장하지 않는다.

## 슬롯·lifecycle

```ts
const topLeft = document.createElement('label');
const input = document.createElement('input'); topLeft.append(input);
const bottomRight = document.createElement('span'); bottomRight.textContent = '사용자 안내';
const widget = new HGridXWidget(columns, store, {slots: {topLeft, bottomRight}, filterButton: false, summary: false});
widget.mount(host);
widget.destroy(); // 슬롯 분리. input 값·자식·사용자 이벤트 보존
// 같은 슬롯 DOM을 다른 Widget에 재사용 가능
```

HTML 문자열과 복제를 사용하지 않는다. 같은 요소의 중복·부모가 있는 요소·host 자신/조상은 슬롯을 옮기기 전에 모두 검사한다. Widget은 연결·배치·분리만 맡고 원래 부모로 복귀시키지 않는다. framework 컴포넌트·이벤트·외부 자원은 호출 앱 책임이다. 동적 교체 API와 framework adapter는 없다.

mount는 한 번만 시도하며 실패하면 종료 상태가 된다. 부분 DOM·슬롯·구독·Grid를 정리하고 새 Widget에서 슬롯을 재사용한다. 정상 mount 후 재mount 오류는 기존 화면을 유지한다. destroy는 멱등이며 예약 frame·자체 리스너·구독·소유 DOM과 Grid를 정리한다. host의 기존 다른 자식과 기본 Widget의 외부 Store는 보존한다. callback의 destroy 이후 갱신은 중단한다.

## 조회 전용 로컬 페이징

전체 입력 배열은 얕게 복사하고 row 객체는 공유한다. 배열을 sort/splice하지 않으며 외부 구조 교체는 setData로 전달한다.

| 옵션 | 기본값 | 동작 |
| --- | --- | --- |
| `page` | `1` | 1부터 시작하는 초기 페이지. 양의 안전한 정수여야 한다. 로컬에서는 범위를 넘으면 마지막 페이지로 제한하고, 원격에서는 첫 요청에 사용한다. |
| `pageSize` | `50` | 페이지당 행 수. 양의 안전한 정수여야 한다. |
| `pageSizeOptions` | `[20, 50, 100]` | 페이지 크기 선택 목록. 양의 안전한 정수만 허용하며, 현재 크기가 목록에 없으면 선택지에 추가한다. |

`setPage()`는 안전한 정수만 허용하며 0·음수·초과는 범위로 제한한다. 0건은 내부 페이지 1, UI 0 / 0이며 이동 버튼이 비활성화된다.

정렬·필터·선택·SUM/AVG는 현재 페이지에만 적용한다. 필터 결과가 0건이어도 전체 행(`total`)와 페이지 수는 그대로다. 페이지 교체는 loadData→Header 필터/정렬 초기화→열림 상태 복원→스크롤 초기화 순서다. 크기 변경과 `setData()`는 1페이지로 이동한다. `reset()`은 현재 크기로 1페이지를 다시 구성하고, 교체 중 발생한 예외는 호출 지점에서 동기로 전달한다.

`slots.pagination`에 부모가 없는 `HTMLElement`를 전달하면 집계 아래 별도 행에서 기본 페이지 이동 및 페이지당 행 수 컨트롤을 대체한다. 로컬 페이징과 페이지별 로딩에서 사용할 수 있다. 사용자 컨트롤은 `setPage()`, `setPageSize()`로 동작을 연결하고 `getState()`와 `pageChange`로 표시를 갱신한다. 페이지별 로딩의 상태 안내와 재시도 버튼은 위젯이 표시한다. `destroy()`가 슬롯 요소를 분리하므로 다시 사용할 수 있다.

editType 문자열·객체·함수 선언은 생성 시 거부한다. 함수가 null을 반환할 가능성만으로 조회 열로 추정하지 않는다. displayType checkbox는 표시 전용으로 허용한다. 나중에 Core API로 editType을 추가하거나 직접 데이터를 편집하는 사용은 지원하지 않는다. 편집형 페이징은 별도 계약 대상이다. 조회용 [HGridXInfiniteWidget](infinite-widget.md)은 누적 데이터와 별도 로딩 수명을 관리한다.

## 조회 전용 페이지별 로딩

```ts
const local = new HGridXPagingWidget(columns, allRows, {pageSize: 50});
const remote = new HGridXPagingWidget(columns, {
  page: 3,
  pageSize: 50,
  loader: ({page, pageSize, signal}) => fetchOrders({page, pageSize, signal})
});
remote.mount(host);
```

두 번째 인자로 배열을 전달하면 로컬 모드, `HGridXRemotePagingWidgetOptions<Row>`를 전달하면 페이지별 로딩 모드다. 로더는 `HGridXPagingLoadRequest`를 받아 `Promise<HGridXPagingLoadResult<Row>>`로 `{rows, total}`을 반환한다. 페이지는 1부터 시작하고, 오프셋이 필요하면 `(page - 1) * pageSize`로 계산한다. HTTP, 인증, 응답 변환은 앱에서 맡는다.

`total`은 전체 조회 조건에 해당하는 정확한 행 수이며 0 이상의 안전한 정수다. 유효한 페이지는 그 구간의 행을 모두 반환해야 하고, 전체 0건 또는 범위를 벗어난 페이지는 빈 배열을 반환해야 한다. 건수 감소로 요청 범위를 벗어나면 마지막 유효 페이지를 한 번 요청한다. 보정 요청도 범위를 벗어나거나 응답 형식·행 수가 잘못되면 실패로 처리한다. 전체 행(`total`)은 첫 성공 전까지 —로 표시한다.

mount에서 `page` 옵션의 페이지를 로드한다. mount 전에 원격 시작 페이지를 지정할 때는 생성 옵션을 사용한다. `setPage(page)`와 `setPageSize(size)`는 동기적으로 요청을 예약하고 void를 반환한다. 첫 성공 이후 페이지 번호는 마지막으로 확인한 범위로 제한하며, 크기를 바꾸면 새 크기의 1페이지를 요청한다. 일반 요청은 대상과 크기가 같은 진행 중 요청을 공유한다. `reset()`은 진행 중인 요청을 취소하고 같은 대상이어도 새로 요청한다. 취소된 응답은 무시한다. `destroy()`는 진행 중 요청을 취소한다.

성공한 응답의 행, 페이지 번호, 크기와 `total`을 함께 반영한다. 정렬·필터, 선택 집계, CSV는 현재 페이지에 적용한다. 페이지가 교체되면 로컬 페이징과 같은 초기화 규칙을 적용한다. 실패하면 마지막 성공 페이지를 유지하고 로딩 영역에 재시도 버튼을 표시한다.

- `getState(): Readonly<HGridXPagingState>`는 마지막 성공 페이지와 크기, `total`, 로딩 여부와 오류를 반환한다. 원격 첫 성공 전에는 페이지 1, 설정된 크기, `total: null`을 반환한다.
- `reset(): Promise<void>`은 앱에서 조회 조건을 바꾼 뒤 현재 크기로 1페이지부터 다시 조회한다. 호출 시 이전 오류를 지우고, 성공할 때까지 마지막으로 반영한 행·페이지·`total`을 유지한다. mount 전이나 destroy 후에는 즉시 완료한다.
- `reload(): Promise<void>`는 현재 페이지와 크기를 다시 요청한다. `retry(): Promise<void>`는 실패한 페이지와 크기를 다시 요청한다. 진행 중에 `retry()`를 호출하면 해당 요청의 완료를 기다린다. 로더 실패는 `getState().error`와 `loadError` 이벤트로 확인한다.
- `redraw(): void`는 현재 데이터로 Grid·집계·페이지 이동 영역을 다시 그린다.
- 페이지별 로딩에서 `setData(rows)`는 `TypeError`를 던진다. `reload()`와 `retry()`는 로컬 모드 또는 mount 전·destroy 후에는 즉시 완료한다.

## 예제 실행

[독립 실행 예제](usage.md#로컬-페이징-widget)의 TypeScript 코드를 설치한 앱에서 실행한다. 앱에서 페이지별 loader를 제공할 때는 응답 순서가 바뀌거나 재시도하는 경우를 함께 확인한다.

## Grid 이벤트 연결

Widget을 만든 직후부터 내부 Grid의 공개 이벤트를 연결할 수 있다. 등록 함수는 등록 한 건을 제거하는 함수를 반환한다. Widget의 destroy는 내부 Grid와 이벤트도 함께 정리한다.

```ts
const stop = widget.grid.on("cellClick", ({row, col}) => console.log(row, col));
stop();
```

## Widget 이벤트

| Widget | 이벤트 | 발생 조건과 payload |
| --- | --- | --- |
| Paging | pageChange | mount 전에 발생하지 않는다. 로컬은 첫 mount 때 그 시점의 상태를 한 번 알리고, 이후 페이지 이동·크기 변경·setData·reset을 반영한 뒤 알린다. remote는 응답 반영 뒤 알린다. payload는 page, pageSize, total이다. |
| Paging | loadError | remote 요청 실패 뒤. error, 요청한 page와 pageSize |
| Infinite | load | 행 반영과 상태 확정 뒤. addedCount, loaded, total, done |
| Infinite | loadError | 로더 또는 응답 검증 실패 뒤. error |

Paging에서 현재 페이지를 다시 선택하거나 무효가 된 응답은 pageChange를 발생시키지 않는다. 성공한 reset·reload·retry는 현재와 같은 페이지를 반영해도 pageChange를 보낸다. Infinite는 reset 이후 새 응답을 반영할 때 load를 보내며, 빈 비종료 응답의 addedCount는 0이다. Infinite의 reset 호출 자체와 취소·reset·destroy로 무효가 된 응답에는 이벤트가 없다.

on은 mount 전에 등록할 수 있고 해제 함수를 반환한다. off는 같은 함수의 등록을 모두 제거한다. 이벤트는 동결된 payload에 type과 실제 widget 인스턴스를 담는다. Grid 활성 상태와 독립적으로 발생하며 destroy 뒤에는 종료한다. listener 예외는 다른 listener를 중단시키지 않고 Grid의 error 이벤트에 widget:<이벤트 이름>으로 전달한다.

Paging·Infinite는 로더 상태와 데이터 반영을 함께 관리하기 위해 Store를 내부에서 소유한다. 기본 HGridXWidget은 사용자가 넘긴 Store의 store.on()을 사용한다.
