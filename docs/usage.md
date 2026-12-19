# 개발자 사용 안내

[English](en/usage.md)

## 구성 요소

`HGridX`(그리드) · `HGridXStore`(데이터) · `HGridXWidget` 계열(그리드 + 도구 모음·집계)

| 구성 요소 | 역할 | Store 관계 |
| --- | --- | --- |
| `HGridX` | 그리드 하나의 화면 표시, 선택, 편집, 이벤트 | `HGridXStore`의 데이터를 표시한다. Grid를 종료해도 Store는 사용할 수 있다. |
| `HGridXStore` | Grid 데이터, 정렬, 필터, O/C/U/D 변경 추적 | Pinia·Redux 등의 앱 상태와 별도로 쓰며 여러 Grid가 공유할 수 있다. |
| `HGridXWidget` | 제목·버튼·필터·CSV 도구 모음과 전체 행·선택 셀 집계 | 외부 Store를 사용하며 `widget.grid`로 내부 Grid에 접근한다. `toolbar`·`footer`로 영역을 숨길 수 있다. |
| `HGridXPagingWidget` | 로컬 배열 또는 loader를 받는 읽기 전용 페이징 | 자체 Store를 소유하고 종료 시 정리한다. |
| `HGridXInfiniteWidget` | 스크롤할 때 loader로 다음 묶음을 불러오는 읽기 전용 위젯 | 자체 Store를 소유하고 종료 시 정리한다. |

```text
HGridXStore → HGridX가 데이터를 표시
HGridXWidget → HGridX + 도구 모음 + 집계
HGridXPagingWidget / HGridXInfiniteWidget
  → HGridX + 내부 HGridXStore
```

## 사용 시 주의사항

- CSS는 `@hgridx/core/style.css`에서 따로 가져옵니다. Grid를 연결할 컨테이너에 높이를 지정합니다.
- Store의 변경과 조회는 동기입니다. Store 변경에 따른 Grid DOM 갱신은 다음 animation frame에 일어나므로 즉시 확인해야 할 때는 `grid.redrawBody()` 또는 `grid.redrawAll()`을 호출합니다.
- Store는 브라우저 메모리에 적재된 JSON 행을 사용합니다. 정렬과 필터는 현재 메모리의 행에 적용됩니다. Widget의 loader를 사용하면 HTTP 요청과 서버 조회 조건은 호출 앱이 처리합니다.
- 셀 편집은 Enter, F2, 더블클릭 또는 `grid.startEdit()`으로 시작합니다.
- 열 가상화의 기본값은 `false`입니다. `columnVirtualScroll: true`는 본문에 적용되고 전체 헤더와 고정 열은 유지됩니다.
- 화면을 제거할 때 `grid.destroy()` 또는 `widget.destroy()`를 호출합니다. 외부 Store는 마지막 사용자가 종료할 때 `store.dispose()`로 정리합니다.

## 생성과 종료

[패키지 설치](../README.ko.md#시작하기)를 마친 앱에서 아래 코드를 실행합니다. 화면에 `<div id="grid"></div>`를 추가합니다.

```ts
import {HGridX, HGridXStore, type HGridXColumn} from '@hgridx/core';
import '@hgridx/core/style.css';

type Row = {name: string; score: number};
const wrapper = document.querySelector<HTMLElement>('#grid')!;
const store = new HGridXStore<Row>([{name: 'Ada', score: 10}], {score: 'number'});
const columns = [
  {bind: 'name', text: '이름', width: 140, fixed: true, editType: 'text'},
  {bind: 'score', text: '점수', width: 120, editType: 'number'}
] satisfies HGridXColumn<Row>[];
const grid = new HGridX(columns, store, {overscanRows: 10, toastDurationMs: 2500});
wrapper.style.height = '320px';
grid.mount(wrapper);
// 화면이 필요 없을 때 grid.destroy()를 호출합니다.
// Store도 더 이상 사용하지 않을 때 store.dispose()를 호출합니다.
```

wrapper에는 실제 높이가 필요하다. Grid는 한 번 mount하며 destroy 후에는 새 인스턴스를 만든다. 외부 Store는 Grid가 소유하지 않는다. React에서는 effect cleanup에서 grid.destroy(), Vue에서는 onUnmounted에서 grid.destroy()를 호출한다. StrictMode 등 재마운트에서도 매번 새 Grid를 생성한다. framework dependency는 package에 포함하지 않는다.

생성 옵션에서 값이 `undefined`가 아닌 알 수 없는 키를 넘기면 `TypeError`가 발생한다. 옵션은 생략하거나 객체로 전달한다.

`grid.getInitialOptions()`는 생성자에 전달한 옵션을 읽기 전용으로 반환한다. 일반 객체와 배열은 생성 시 복사해 동결하고, 함수·클래스 인스턴스·DOM 요소는 기존 참조를 유지한다. 옵션을 생략하면 빈 객체를 반환한다. 기본값은 채우지 않으며 setter를 호출하거나 Grid를 종료한 뒤에도 같은 스냅샷을 반환한다. Widget에서는 `widget.grid.getInitialOptions()`로 내부 Grid의 생성 옵션을 조회한다.

래퍼가 `createGrid()`로 받은 Grid에 기본 테마를 적용하는 예다. `createGrid()`에서 별도로 `setTheme()`를 호출한 값은 초기 옵션에 포함되지 않으므로, 래퍼에서 유지할 테마는 생성 옵션으로 전달한다.

```ts
const grid = createGrid();
if (grid.getInitialOptions().theme === undefined) {
  grid.setTheme({preset: 'teal'});
}
grid.mount(wrapper);
```

React에서 component가 Store까지 소유하는 경우의 연결 형태다. 외부에서 전달받은 Store라면 cleanup에서 dispose하지 않는다.

```tsx
import {useEffect, useRef} from 'react';
import {HGridX, HGridXStore} from '@hgridx/core';
import '@hgridx/core/style.css';
export function ExampleGrid() {
  const element = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const store = new HGridXStore([{name: 'Ada'}]);
    const grid = new HGridX([{bind: 'name'}], store);
    grid.mount(element.current!);
    return () => {grid.destroy(); store.dispose();};
  }, []);
  return <div ref={element} style={{height: 320}} />;
}
```

Vue 3의 같은 소유권 예시다. 아래 framework 예시는 lifecycle 연결 설명이며 실제 React/Vue consumer 실행 결과로 간주하지 않는다.

```vue
<script setup lang="ts">
import {ref, onMounted, onBeforeUnmount} from 'vue';
import {HGridX, HGridXStore} from '@hgridx/core';
import '@hgridx/core/style.css';
const element = ref<HTMLElement>();
let grid: HGridX<{name: string}> | undefined;
let store: HGridXStore<{name: string}> | undefined;
onMounted(() => {
  store = new HGridXStore([{name: 'Ada'}]);
  grid = new HGridX([{bind: 'name'}], store);
  grid.mount(element.value!);
});
onBeforeUnmount(() => {grid?.destroy(); store?.dispose();});
</script>
<template><div ref="element" style="height:320px" /></template>
```

## 데이터 변경과 화면 반영

```ts
store.setValue(0, 'score', 20);
// 데이터와 Store 알림은 이미 반영됨. Grid DOM은 다음 frame에 갱신됨.
grid.redrawBody(); // 즉시 DOM을 확인해야 할 때만 사용
store.batch(current => {
  current.setValue(0, 'score', 30);
  current.addRow();
});
const changes = store.getUpdatedDataObject();
```

`setValue`는 true=실제 변경, false=무변경·검증 거부·재진입 중단, null=잘못된 행/bind다. false만으로 검증 실패를 단정하지 않는다. getRowData/getData의 row는 live 참조다. 직접 속성을 바꾸면 CUD·validation·알림을 거치지 않는다. getData()는 표시 순서이며 getData(true)는 정렬·필터를 무시한 기본 순서다. 둘 다 삭제 제외·수정값 반영이며 배열만 복사한다.

기본 UI 언어는 영어(`"en"`)다. 생성 옵션 `language: "ko"`로 한국어를 선택할 수 있으며 `zh`, `ja`도 지원한다.

대량 변경에는 batch를 사용한다. Grid.setEnabled(false)는 단순 알림 중지가 아니라 사용자 입력·편집·스크롤 렌더까지 중지한다. Store.suspendEvents()는 validation callback과 notification 제어이며 같은 기능이 아니다.

## HGridXStore

`HGridXStore`는 그리드 데이터를 담는 Store다. 브라우저에 있는 행의 조회, 정렬, 필터와 변경 추적을 맡긴다. 앱의 화면 상태는 Pinia나 Redux 같은 상태 관리 도구에서 별도로 관리할 수 있다.

### 행 조회와 인덱스

`getRowCount()`는 표시 행 수, `getTotalRowCount()`는 정렬·필터와 관계없이 현재 존재하는 모든 행 수를 반환한다. `getSourceIndex(표시행)`은 현재 `loadData()`의 원본 배열 인덱스를 반환하며 생성 행과 잘못된 위치에는 `-1`을 반환한다. `getSourceView()`는 원본 순서에 생성·수정 값을 반영하고 삭제 행을 제외한 동기 조회 뷰다. Store의 iterator는 매번 현재 뷰를 읽으므로 순회 중 변경이 필요하면 먼저 필요한 값을 복사한다.

`getRowData()`와 `getValue()`는 잘못된 행 위치에 `null`을 반환한다. `getValue()`에서 등록되지 않은 bind는 `null`, 등록된 bind의 자기 속성이 없는 행은 `undefined`를 반환한다. 바인딩은 초기 타입 맵과 첫 행의 키에서 등록하며, 추가 바인딩은 `registerBinds()` 또는 `setDataTypeColumns()`로 지정한다. `getColumnDataType(bind)`는 지정한 타입 또는 `undefined`다. `loadData()`는 뷰와 변경 상태를 초기화하고 타입과 등록한 알림을 유지한다.

### 수정과 저장 데이터

원본 행을 Store API로 처음 수정하면 얕은 복사본을 만들고 원본과 같은 값으로 돌아간 필드를 변경 추적에서 제거한다. 수정 필드가 모두 복원되면 원본 행 참조를 다시 반환한다. 중첩 값은 공유된다. 입력 배열을 직접 변경한 경우 다시 `loadData()`로 등록한다.

`setValue()`의 결과는 [데이터 변경과 화면 반영](#데이터-변경과-화면-반영)을 따른다. 숫자 타입은 유한한 숫자와 유효한 숫자 문자열을 받아들이며 빈 값은 `null`로 변환한다. 타입을 지정하지 않으면 입력 값을 그대로 저장한다. `beforeValueChange`는 변환 뒤 실제 쓰기 전에 실행한다. 검증에서 다른 구조나 뷰를 적용하면 바깥 쓰기는 중단되고 그 안에서 이미 수행한 변경은 유지된다. 검증 함수가 던진 예외는 호출자에게 전달된다.

`getUpdatedDataObject()`는 `{addedData, updatedData, deletedData}`를 반환한다. 생성 행은 기본 행 순서, 수정·삭제 행은 원본 인덱스 순서다. 삭제 데이터에는 원본 값이 들어가며 생성 후 삭제한 행은 제외한다. 행은 얕은 복사다. `getChangedIndexes()`의 수정·삭제 인덱스는 두 호출 사이에 Store를 변경하지 않을 때 같은 순서로 대응한다. `getChangedColumns()`는 수정된 열 이름의 새 배열을 반환한다.

생성 행은 빈 객체에서 시작한다. `addRow()`와 `insertRow()`가 반환한 인덱스는 활성 정렬·필터에서 새 행의 표시 위치를 보장하지 않는다. `deleteRows()`는 호출 시작 시의 표시 인덱스를 사용하며 중복과 잘못된 인덱스를 제외한 실제 삭제 수를 돌려준다. `deleteAll()`은 숨은 행까지 삭제하고, `reset()`으로 원본을 복원할 수 있다. 변경 이력 없이 데이터를 비우려면 `loadData([])`를 사용한다.

`batch()`는 동기 콜백을 실행하고 반환값을 돌려준다. 중첩은 가능하고 호출 진입 시의 알림 상태를 복원한다. 변경이 있으면 구독 알림을 병합하고, 최종 표시 행 수가 달라졌을 때 행 수 변경을 알린다. 종료 후 알림을 보내기 전에 발생한 변경은 콜백 예외가 있어도 유지된다. 비동기 작업은 `batch()` 밖에서 완료한 뒤 그 결과를 적용한다. 변경 알림 이름과 등록 예시는 [Store 이벤트](#store-이벤트)를 참조한다.

### 정렬·필터와 고유 값

`setSort([{bind: "group", direction: "asc"}, {bind: "score", direction: "desc"}])`는 첫 조건부터 비교한다. `getSort()`는 실제 적용한 조건을 우선순위 순서로 담은 동결 스냅샷이다. 방향은 대소문자를 구분하지 않으며 기본값은 asc다. 없는 bind와 잘못된 방향은 건너뛰고, 유효한 정렬 기준이 없으면 정렬을 해제한다. 결측값은 양방향 모두 끝에 오고, 문자열 정렬은 실행 환경의 로캘을 따른다. 헤더 방향 표시는 같은 바인딩을 쓰는 표시 열에 반영된다.

`filterData((row, rowIndex, view) => ...)`는 기본 순서에서 행을 평가한다. 콜백의 `view`는 평가 중인 행과 같은 데이터를 읽는다. 동기 적용과 알림이 정상 완료돼 결과가 유지되면 `true`, 다른 구조·뷰 변경으로 적용이 중단되면 `false`다. 필터 술어가 예외를 던지면 예외를 호출자에게 전달한다. `getDistinctValues()`는 표시 뷰의 고유 값을 ASC 비교 규칙으로 정렬하고 원래 값을 반환한다. 두 번째 인자가 `true`이면 기본 순서의 전체 행에서 수집한다.

행 값을 수정해도 현재 정렬·필터 결과에서 위치와 포함 여부는 유지된다. 바뀐 값으로 다시 계산하려면 정렬·필터를 재적용한다. 헤더 텍스트 필터는 Enter 또는 포커스 이동 때 확정되며 한글 조합 중에는 대기한다. 기본 구분자 `;`로 나눈 같은 입력의 검색어는 하나라도 일치하면 통과한다. 여러 열의 조건과 값 목록 체크 조건은 모두 만족해야 한다. `loadData()` 뒤 보존된 헤더 입력은 다음 확정 시 현재 데이터에 적용된다.

## 열과 좌표

`grid.getColumnIndex(bind)`는 현재 순서에서 문자열 `bind`가 일치하는 첫 열의 위치를 반환한다. 숨김 열도 포함하며 해당 열이 없으면 `-1`을 반환한다. `grid.getDisplayValue(row, col)`은 표시 좌표에서 CSV의 `values: "display"`와 같은 형식을 적용한 문자열을 반환한다. CSV 인용·이스케이프, 반복값 숨김, 사용자 렌더러의 DOM은 반영하지 않는다. 체크박스는 `"true"` 또는 `"false"`로 읽으며 잘못된 좌표에는 `null`을 반환한다. 두 메서드는 mount 전에도 사용할 수 있다.

### 열 배치와 Header 필터 저장

```ts
const saved = JSON.stringify({columns: grid.getColumnState(), filters: grid.getFilterState()});
const {columns: columnState, filters: filterState} = JSON.parse(saved);
nextGrid.applyColumnState(columnState);
nextGrid.setFilterState(filterState);
```

`getColumnState()`와 `getFilterState()`는 호출할 때마다 동결된 복사본을 반환한다. 복원은 생성 시 열 인덱스와 현재 문자열 `bind`가 일치하는 열에만 적용한다. 열 정의 순서를 바꾸면 저장한 상태의 호환성을 확인한다. 함수형 bind와 빈 bind는 `null`로 기록되므로 같은 위치의 다른 함수형 bind를 구분할 수 없다.

`applyColumnState()`는 유효한 열을 배열 순서로 배치하고 생략한 열을 현재 상대 순서대로 뒤에 둔다. 폭 `0`은 숨김이며, 입력 상태에서 가장 오른쪽 `fixed: true` 열까지 모두 고정한다. 생략한 열의 기존 고정은 해제하며, 유효한 입력 항목에 `fixed: true`가 하나도 없으면 모든 열의 고정을 해제한다. 유효한 항목이 하나도 없으면 현재 배치를 유지한다. 실제 배치가 바뀌면 편집을 취소하고, mount 이후에는 폭이 바뀐 열별로 `columnResize`를 모아 전달한다.

`setFilterState()`는 Header 조건을 한 번에 적용하므로 빠진 열의 조건은 지워진다. 체크박스 값은 `getFilterState()`가 반환한 저장용 문자열을 그대로 사용한다. 조건을 적용하면 기존 Header 필터 경로와 같이 Store의 현재 필터를 교체한다. `setFilterState([])`는 현재 필터가 이 Grid에서 적용한 것일 때만 Store 필터를 해제한다. 앱이 별도로 적용한 Store 조건은 저장 결과에 포함되지 않는다. 열·필터 복원은 mount 전에도 가능하며, 종료 후 조회는 빈 배열을 반환한다.

`bind`는 JSON 필드 이름 또는 셀 값을 계산하는 동기 함수다. 일반 Grid·Store 조회는 현재 표시 순서의 인덱스를 사용한다. 정렬·필터 후 표시 행의 원본 키가 필요하면 `getSourceIndex(row)`를 사용하며 영구 ID로 사용하지 않는다. `addRow` 직후 새 필드는 문자열 `bind` 또는 `store.registerBinds()`로 등록한다.

```ts
{text: "합계", displayType: "number",
 bind: ({store, row}) => Number(store.getValue(row, "price")) * Number(store.getValue(row, "quantity"))}
```

함수는 `HGridXBindParams`의 `{store, row, col, bind, purpose}`를 받는다. `purpose: "render"`에서는 표시 순서의 행을 읽고, 반환값은 셀 표시·이벤트·복사·CSV에 반영된다. `purpose: "filter"`에서는 정렬·필터를 무시한 기본 순서의 모든 현재 행을 읽는다. 활성 필터에서 `appendData()`를 호출하면 새 행도 같은 방식으로 평가한다. `col`은 헤더 필터 조건을 확정한 시점의 열 인덱스다.

`store.getValue(row, field)` 또는 `store.getRowData(row)`로 같은 행의 필드를 읽는 방식을 권장한다. `store`에 공개된 읽기 메서드는 이 두 메서드와 `getRowCount()`다. 인자를 보관하거나 반환된 행 객체를 변경하지 않는다. 순번이나 다른 행에 의존하는 계산은 표시와 필터 결과가 달라질 수 있다. 표시 전용 계산에는 `noFilter: true`를 지정하거나 `purpose`에 따라 계산한다.

함수 `bind` 열의 헤더 입력과 값 목록은 계산 결과를 사용한다. `displayType` 서식과 `comboOptions`의 코드·표시명 매핑은 적용 범위에서 제외한다. 값 목록은 일반 필터처럼 같은 라벨을 묶고, 숫자는 수치 순서, 문자열과 날짜 객체는 문자열 표현 순서로 정렬한다. `null`, `undefined`, 빈 문자열은 같은 빈 값 항목이다. 편집과 열별 헤더 정렬은 문자열 `bind`가 있는 열에서 지원한다. 계산 열의 콜백과 셀 이벤트에서 `bind`는 `undefined`이며, `getColumnBind(col)`는 빈 문자열을 반환한다. 계산 함수는 `getColumnDefinition(col).bind`로 조회한다.

헤더 `text`에 줄바꿈을 넣으려면 `text: "분기별\n매출"`처럼 지정한다. 그룹 헤더의 `text` 배열 항목에도 적용된다. 기본 32px 헤더에는 두 줄이 표시된다. 줄이 더 많으면 `headerHeight`로 해당 헤더 행의 높이를 지정할 수 있다.

```ts
grid.selectCell(0, 1); // 선택만 함
grid.ensureCellVisible(0, 1); // 화면 노출
grid.selectRange(0, 9, 0, 1); // 시작 행, 끝 행, 시작 열, 끝 열; 양 끝 포함
grid.updateColumnDefinition(1, {width: 180});
grid.resetColumnDefinitions();
store.setSort([{bind: 'score', direction: 'desc'}]);
store.filterData(row => row.score >= 10);
```

마지막 `fixed: true` 열까지 앞 열이 함께 고정된다. `showFixedHeaderIndicator: false`는 표시만 끈다. 열 너비를 `0`으로 설정하면 열이 숨겨진다. 너비를 바꿀 때는 `setColumnWidth()` 또는 열 정의 API를 사용해 헤더와 본문의 레이아웃을 함께 갱신한다.

다단 헤더의 그룹 크기는 하위 열 너비와 헤더 행 높이의 합으로 정한다. 최상위 그룹 헤더의 드래그는 하위 열을 함께 옮기며 고정 열과 `noDrag`의 이동 제한을 적용한다. 대상 헤더의 왼쪽 절반에 놓으면 앞에, 중앙부터 오른쪽 절반에 놓으면 뒤에 삽입한다.

헤더 오른쪽의 크기 조절 영역을 끌어 포인터를 놓으면 너비가 적용된다. 그룹 헤더에서는 마지막 표시 열의 너비를 바꾼다. 숨긴 열은 다음 표시 헤더의 왼쪽 복구 영역을 오른쪽으로 끌어 연다. 연속으로 숨긴 열은 뒤쪽부터 복구한다.

헤더 기본 정렬은 가운데다. `headerAlign`으로 정렬을 지정한다. `.hgx__header-text`가 제목 말줄임을 맡으므로 `.hgx__header-cell`에 `overflow: hidden`을 지정하면 크기 조절 영역과 드롭 표시가 잘릴 수 있다. 제목은 헤더 요소의 `textContent` 또는 `dataset.headerText`로 읽을 수 있다.

### 헤더 내용 꾸미기

`grid.getHeaderContentElement(colIndex)`는 현재 표시 순서의 0부터 시작하는 열 인덱스로 최하위 헤더 셀의 안쪽 내용 요소를 반환한다. 병합된 열은 같은 요소를 공유할 수 있다. 숨겨진 열이나 잘못된 인덱스, mount 전과 destroy 후에는 `null`을 반환한다. 헤더 재생성 시 요소가 교체되므로 `headerRender`에서 다시 조회한다.

내용을 체크박스 하나로 교체하면 Grid 기본 CSS가 본문 체크박스와 같은 크기와 색상을 적용하고 헤더 가운데에 배치한다. 본문 열에 `align: "center"`를 지정하면 가로 중심이 일치한다. 체크 상태와 `change` 동작은 앱에서 관리한다.

```js
grid.on("headerRender", () => {
  const content = grid.getHeaderContentElement(grid.getColumnIndex("checked"));
  if (!content) return;
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.setAttribute("aria-label", "예제 행 모두 선택");
  checkbox.checked = store.getData().every(row => row.checked === true);
  checkbox.addEventListener("change", () => {
    for (let row = 0; row < store.getRowCount(); row++) {
      store.setValue(row, "checked", checkbox.checked);
    }
  });
  content.replaceChildren(checkbox);
});
grid.mount(container);
```

### 셀 글자 스타일

`fontStyle`은 `"normal"`, `"italic"`, `"oblique"`를, `textDecoration`은 `"none"`, `"underline"`, `"line-through"`, `"overline"`을 지원한다. 둘 다 고정값 또는 `color`와 같은 인자 `{store, row, col, bind}`를 받는 함수로 지정할 수 있다. 함수가 `null`이나 `undefined`를 반환하면 Grid가 지정한 해당 스타일을 해제한다. 스타일 옵션은 클릭 동작을 연결하지 않는다.

```ts
{bind: "name", fontStyle: "italic",
  textDecoration: ({store, row}) => store.getValue(row, "hasDetails") ? "underline" : undefined}
```

### 코드 목록과 combo

`comboOptions`에 코드와 표시 이름을 넣고, `displayType: "combo"`와 `editType: "combo"`를 필요한 곳에 각각 지정한다.

```ts
const store = new HGridXStore([{ shipment: "transit" }]);
const grid = new HGridX([{
  bind: "shipment",
  text: "배송 상태",
  displayType: "combo",
  editType: "combo",
  comboOptions: [
    { code: "transit", label: "배송 중" },
    { code: "delivered", label: "배송 완료" },
    { code: "preparing", label: "배송 준비" }
  ]
}], store);
```

- 표시는 코드에 대응하는 이름을 사용한다. 미등록 코드는 원본대로 표시하고 `null`과 `undefined`는 빈칸으로 표시한다. `""`도 등록하면 표시 이름을 갖는 코드다.
- 코드 타입은 문자열 또는 유한한 숫자다. `1`과 `"1"`은 다른 코드다. 여러 코드에 같은 이름을 지정할 수 있다. 열을 초기 설정하거나 `updateColumnDefinition()`으로 옵션을 전달할 때 중복 코드는 `TypeError`가 발생한다. 그리드는 전달받은 배열을 참조한다. 빈 배열을 전달한 뒤 같은 배열에 옵션을 채우면 다음 셀 렌더링과 새로 여는 필터·편집기에 반영된다. 배열 변경 자체는 렌더링을 예약하지 않는다. 이후 배열을 수정해서 같은 코드가 여러 개 생기면 첫 번째 유효한 항목을 사용하고 잘못된 항목은 건너뛴다. 열려 있는 편집기는 열었을 때의 선택 목록과 코드를 유지한다.
- 선택형 필터의 목록과 검색은 표시 이름을 사용하고 적용된 조건은 코드 기준으로 비교한다. 같은 이름이 표시되는 항목은 코드 표기를 덧붙여 구별한다. `displayType`이 함수인 열에 `comboOptions`가 설정되어 있으면 필터는 열의 공통 목록을 사용한다. 정렬과 헤더 텍스트 필터는 기존 Store 값 기준이다.
- 셀 복사와 CSV `values: "display"`는 매핑된 이름을 사용한다. 기본 CSV `values: "raw"`는 저장된 코드를 사용한다. `cellRenderCallback`에는 원본 코드와 기본 표시가 끝난 셀 요소가 전달되므로 필요하면 표시 이름을 배지로 감쌀 수 있다.
- 언어 변경 등으로 이름을 교체하려면 `updateColumnDefinition(index, {comboOptions})`를 호출한다. 코드 기준으로 적용된 필터는 유지하고, 열려 있는 필터 목록과 진행 중인 편집은 닫는다.

[편집과 Store 타입 계약](cell-editing.md#combo-편집)

### 셀 렌더링 확장

`color`, `backgroundColor`, `align`, `displayType`은 행별로 값을 계산하는 동기 함수를 받을 수 있다. 색상을 생략하면 기본 스타일을 쓰고, 유효한 정렬·표시 타입을 반환하지 않으면 왼쪽 정렬·일반 텍스트를 사용한다. `editType` 함수에서는 `null`로 편집을 막을 수 있다. 각 함수는 현재 표시 좌표를 받는다. 본문 정렬은 헤더 정렬과 독립적이다.

줄무늬 예시 `backgroundColor: ({row}) => row % 2 === 0 ? "#fff" : "#f8fafc"`. row는 0부터 시작하는 표시 행이다. 색·정렬·표시·editType 함수의 store는 읽기 전용 뷰다. 콜백 밖에 보관하지 않는다.

기본 표시 뒤 자식 DOM을 추가하거나 바꾸려면 `cellRenderCallback`을 사용한다. 인자로 `{cellElement, store, row, col, bind, value}`를 받는다. 반복 숨김으로 값을 표시하지 않는 셀은 콜백을 호출하지 않는다. 화면 갱신과 셀 재사용 시 다시 호출될 수 있으므로 셀 요소를 행의 영구 참조로 사용하지 않는다.

```ts
const columns = [{
  bind: "name",
  cellRenderCallback: ({cellElement, value}) => {
    const label = document.createElement("span");
    label.textContent = String(value ?? "");
    cellElement.replaceChildren(label);
  },
}];
```

이벤트 리스너 같은 자원을 만들면 해제 함수를 반환한다. 새 렌더, 셀 재사용·제거 또는 Grid 종료 시 이전 해제 함수를 실행한다. 렌더 콜백 오류는 `error` 이벤트로 보고하고 기본 표시를 복구한다. 셀 자체의 배치·상태·접근성은 Grid가 관리하며, 확장이 만든 자식의 접근 가능한 이름은 앱이 제공한다. 편집 가능한 체크박스의 기본 입력은 유지한다.

앱이 별도의 행 상태를 표시할 때는 업무 상태를 일반 필드에 담고 `cellRenderCallback`에서 표시한다. 서버에서 사용하는 행의 식별자를 기준으로 원본과 변경본을 비교하고, 삭제 예약과 저장 성공·실패는 앱에서 처리한다. Store가 제공하는 변경 추적은 [수정과 저장 데이터](#수정과-저장-데이터)에 설명한다.

숫자 표시 예제인 `displayType: {type: "numberFormat", format: "#,###.##"}`는 `1234567.5`를 `1,234,567.50`으로 표시한다. 소수 마스크 자릿수에 맞춰 반올림하며 `null`, `undefined`, 빈 문자열은 빈칸이다. 표시 서식은 Store의 값과 변경 데이터에 영향을 주지 않는다.

## 선택과 스크롤

`getActiveCell()`은 키보드 이동의 기준이 되는 활성 셀의 표시 좌표를 반환한다. 활성 셀이 없으면 `null`이다. `getSelectedCells()`는 각 선택 셀을 열거한다. `getSelectedRanges()`는 끝 좌표를 포함한 범위 배열을 행·열 순서로 반환하며 숨김 열과 `noSelect` 열을 건너뛴다. 전체 선택처럼 큰 범위를 읽을 때 셀 좌표 배열을 만들지 않는다.

`clearSelection()`은 기준 셀, 활성 셀과 선택을 해제한다. 편집, 스크롤과 Store의 현재 행 위치는 유지한다. 이벤트가 활성화되어 있고 선택 상태가 실제로 바뀌면 빈 `selectedCells`와 마지막 활성 좌표를 담은 `cellSelectionChange`가 한 번 발생한다. 이전 활성 좌표가 없으면 `row`와 `col`은 `-1`이다. mount 전에도 선택을 읽거나 해제할 수 있다.

클릭으로 셀 하나, Shift로 기준 셀부터의 범위, Ctrl/Cmd로 비연속 셀을 선택한다. 숨김 열과 `noSelect` 열은 선택할 수 없다. 방향키·Home/End·PageUp/PageDown은 활성 셀을 이동한다. Ctrl/Cmd+A는 전체 선택, Ctrl/Cmd+C는 표시 뷰의 선택값을 TSV로 복사한다. `getSelectedCells()`와 전체 선택 복사에는 결과 크기에 비례한 비용이 든다.

컨테이너 높이와 `rowHeight`, `headerHeight`로 화면 크기를 지정한다. 고정 높이의 본문 행을 가상화하며 스크롤하는 동안 헤더를 상단에 둔다. `columnVirtualScroll: true`는 좌우 버퍼를 포함한 본문 일반 열만 렌더링한다. 전체 헤더와 고정 열은 유지하며 생성 시 지정한다. 화면 밖 값은 선택·복사·Store 조회에 남아 있다. 브라우저 찾기, 인쇄, 직접 DOM 조회는 현재 렌더링된 요소를 대상으로 한다.

기본 행 높이는 24px, 헤더는 32px, `overscanRows`는 10이다. 다단 헤더 높이는 `[32, 28]`처럼 행별로 지정할 수 있다. `ResizeObserver`가 있으면 컨테이너 크기 변경과 숨김 후 표시를 감지한다. 표시 영역이 돌아왔는데 갱신이 필요하면 `redrawAll()`로 헤더와 본문을 다시 계산한다.

`selectCell()`은 선택만 변경하고 `ensureCellVisible()`은 지정한 셀을 화면에 드러낸다. `getViewportInfo()`와 `viewportChange`는 버퍼를 제외한 가시 범위를 제공한다. `setEnabled(false)` 동안 사용자 입력·콜백과 스크롤에 따른 가상 행 갱신을 멈춘다. 다시 활성화하면 현재 위치를 기준으로 화면을 갱신한다.

`ensureColumnVisible()`은 가로 위치만 맞춘다. `setHorizontalScrollPosition()`은 전달한 오프셋을 유효 범위로 제한하고, `restoreScroll()`은 저장된 세로 위치를 행 경계 기준으로 복원한다. 특정 행을 표시하려면 `ensureCellVisible()`을 사용한다. 표시 행 수와 행 높이의 곱이 내부 한계인 800만 px을 넘으면 논리 행 범위에 비례해 이동한다. 이때 스크롤 이벤트의 `scrollTop`은 논리 위치이며 DOM의 픽셀 위치와 다를 수 있다.

## 이벤트와 편집

```ts
import type {HGridXEventListener} from '@hgridx/core';
const handler: HGridXEventListener<'cellClick', Row> = event => {
  console.log(event.row, event.col, event.bind);
};
const unsubscribe = grid.on('cellClick', handler);
unsubscribe(); // 이 등록 1건만 해제. 반복 호출 가능.
grid.off('cellClick', handler); // 같은 함수 참조 사용
grid.on('beforeEditStart', event => event.bind !== 'name');
grid.on('filterRow', event => event.rowData.score >= 0);
```

메타데이터는 readonly이며 Grid·DOM·Store row/value 참조까지 깊게 동결하지 않는다. handler 중복 등록은 중복 호출하고 off는 동일 함수의 등록을 모두 제거한다. `beforeEditStart`의 `false`는 편집 시작을 막고 `filterRow`의 `false`는 해당 행을 제외한다. 나머지 이벤트는 반환값을 사용하지 않는다. DOM element는 callback 당시 참조이므로 recycling 뒤 계속 보관해 사용하지 않는다.

셀·헤더 클릭 이벤트의 `element`는 Grid가 소유한 `HTMLElement`다. 화면 밖의 API 선택에서는 `element`가 `null`일 수 있다. `originalEvent.target`은 셀 안의 자식 요소일 수 있다. 행과 열은 이벤트의 `row`, `col`, `bind`를 사용하며 DOM 자식 순서로 계산하지 않는다.

편집은 Enter·F2·더블클릭·startEdit으로 시작한다. commitEdit은 정상 저장·무변경에서 true, 거부·중단·편집 없음에서 false다. custom editor와 React/Vue editor 예시는 [편집 계약](cell-editing.md)을 따른다.

## Store 이벤트

`store.getOriginalValue(rowIndex, bind)`는 현재 표시 행에 대응하는 원본 값을 반환한다. 정렬·필터가 적용된 경우에도 같은 행의 원본을 조회하며, `setValue()`로 편집한 값은 `getValue()`로 읽는다. 유효하지 않은 행이나 bind는 `null`, 신규 행 또는 원본에 없는 필드는 `undefined`를 반환한다.

Store는 `store.on('beforeValueChange', (current, event) => event.newValue !== null)`처럼 등록한다. HGridXStoreEventMap과 HGridXStoreEventListener<K, Row>가 이벤트별 타입을 제공한다. load/rowCountChange는 Store만 받고 valueChange/beforeValueChange는 (store, event)를 받는다. on의 해제 함수는 등록 1건, off는 동일 함수의 모든 등록을 제거한다. 등록 순서의 snapshot으로 호출하며 전달 중 등록·해제는 다음 통지부터 반영한다. dispose/이벤트 비활성화 시 후속 호출을 중단한다.

첫 beforeValueChange false 또는 예외에서 후속 validation을 중단한다. Store 예외는 호출자에게 전파하고 변경 후 예외도 저장값을 rollback하지 않는다. validation 중 중첩 쓰기는 공개 callback을 억제하고 내부 표시 갱신은 유지한다. batch와 이벤트 중지 후에는 보류된 표시 갱신과 최종 행 수 변화를 전달한다. Grid 일반 이벤트의 예외 격리와는 다른 계약이다.

Header 생성 결과는 headerRender.headerCells의 readonly 배열이다. scroll 이벤트는 type으로 축을 구분하며 scrollTop/scrollLeft를 제공한다.

사용자 조작은 현재형, 상태 변화는 Change를 붙인다. 보통 동작이 끝난 뒤 통지한다. before로 시작하는 hook은 변경 전 실행되며, filterRow는 필터 평가 중 행 포함 여부를 결정한다.

## 알림과 언어

```ts
import type {HGridXToastHandler} from '@hgridx/core';
const toastHandler: HGridXToastHandler = message => ({message: message.text, durationMs: 1500});
grid.setToastMessageHandler(toastHandler);
grid.setToastMessageHandler(null); // 기본 처리로 복원
grid.setLocaleMessages('en', {sortAscApplied: 'Sorted'});
grid.setLanguage('en');
```

payload는 HGridXToastMessage의 key/text/durationMs/lang이며 반환 객체의 durationMs도 밀리초다. false 반환은 기본 알림 억제, 문자열 반환은 표시 문구 교체다. 언어 등록·선택은 대소문자를 구분하지 않고 소문자로 정규화한다. 미등록 코드는 en으로 선택하며 등록만으로 언어를 바꾸지 않는다. 선택 catalog에 없는 메시지는 en→key 순서로 fallback한다.

생성 옵션에는 columnDraggable(기본 false), columnVirtualScroll(기본 false), `selectionBackgroundColor`와 `selectionTextColor`가 있다. 선택 색상 옵션은 공개 CSS 변수보다 우선한다. 빈 데이터는 현재 언어의 기본 문구를 사용한다. `noDataMessage`나 `setNoDataMessage`에 문자열 또는 언어별 객체를 전달해 재정의할 수 있다.

## 테마와 디자인

`grid.getTheme()`은 현재 테마 옵션의 정규화된 복사본을 반환한다. 예를 들어 `#0af`는 `#00AAFF`가 되며 공개 CSS 변수의 재정의 값은 포함하지 않는다. 프리셋만 바꾸면서 다른 옵션을 유지하려면 `grid.setTheme({...grid.getTheme(), primaryColor: undefined, preset: 'teal'})`을 사용한다. `isEnabled()`는 현재 사용자 입력과 이벤트의 활성 여부를 반환한다. 두 메서드는 mount 전에도 사용할 수 있으며 종료 후에는 각각 `{}`와 `false`를 반환한다.

그리드 본문 끝에서 상위 영역으로 스크롤을 이어가려면 `new HGridX(columns, store, {allowScrollChaining: true})`를 사용한다. 기본값은 `false`다. 화면이나 컨테이너에 [공개 CSS 변수](css-variables.md) `--hgx-overscroll-behavior`를 지정하면 그 값이 우선한다.

```ts
grid.setTheme({preset: 'teal', fontFamily: 'system-ui, sans-serif'});
// 전체 교체: 다음 호출은 preset도 지움
grid.setTheme({fontFamily: 'serif'});
wrapper.style.setProperty('--hgx-fixed-pin-opacity', '0.35');
```

공개 CSS 변수는 wrapper에서 지정하며 열린 Grid에 즉시 반영된다. 우선순위와 내부 변수 경계는 [CSS 변수 안내](css-variables.md), 테마 옵션은 [theme.md](theme.md)를 따른다. 높이·열 폭 등 layout은 CSS 내부 변수 대신 Grid 옵션/API로 설정한다.

## Widget 구성과 로컬 페이징

`HGridXWidget(columns, store, options)`는 외부 Store를 유지하며 제목·onClick 사용자 버튼·필터 토글·논리 선택 집계·detached DOM 슬롯을 조합한다. `HGridXPagingWidget(columns, rows, options)`는 메모리 배열을 내부 페이지 Store에 잘라 표시한다. 전체 행(`total`)은 전체 배열 길이이고 정렬·필터·선택 집계는 현재 페이지에만 적용한다. 첫 페이징 버전은 editType을 거부하는 조회 전용이다.

두 Widget의 읽기 전용 `grid` 속성으로 Grid API를 사용하며 mount와 destroy는 Widget에 호출한다. 전체 API·슬롯 소유권·높이·종료 예제는 [Widget 안내](widgets.md)를 따른다.

누적 로딩은 [Infinite Widget](infinite-widget.md)을 따른다. HGridXStore.appendData는 조회 O 행과 기존 CUD/변환을 보존하고, `getViewportInfo`와 `viewportChange`는 overscan을 제외한 논리 가시 범위를 제공한다. Widget의 loader가 반환한 데이터만 로컬에 추가하며 HTTP는 호출 앱 책임이다.

## 토스트, 언어와 CSV

토스트 위치는 생성 옵션 `toastPosition` 또는 `grid.setToastPosition(position)`으로 지정한다. `top-left`, `top-center`, `top-right`, `bottom-left`, `bottom-center`, `bottom-right`를 지원하며 기본값은 `top-center`다. 위쪽 토스트는 Header 아래에 배치한다. 토스트를 클릭하면 즉시 닫히고, 그대로 두면 표시 시간이 지난 뒤 자동으로 닫힌다.

생성 옵션 `language` 또는 `grid.setLanguage(code)`로 ko, en, zh(간체), ja 및 등록한 언어를 선택한다. `messages` 옵션과 `setLocaleMessages(code, map)`은 메시지를 등록하거나 덮어쓴다. 코드는 대소문자를 구분하지 않으며, 누락 메시지는 en을 거쳐 key로 대체한다. `getLanguage()`는 적용 언어를 소문자로 반환한다. `getMessage(key, {column: "고객명"})` 형태로 `{column}`처럼 이름이 있는 자리표시자를 치환할 수 있다. `onMessagesChanged(listener)`는 언어 및 적용 메시지 변경에 대한 구독 해제 함수를 반환한다. Widget에서는 `gridOptions.language`, `gridOptions.messages`, `widget.grid.setLanguage()`를 사용한다.

CSV는 필터·정렬된 Store의 커밋 값과 보이는 바인딩 열을 현재 표시 순서로 읽는다. `values: "display"`는 셀의 텍스트 서식을 사용하고 체크박스는 `true` 또는 `false`로 내보낸다. 반복값과 `cellRenderCallback`이 적용되기 전의 서식 값을 내보낸다. 기본 옵션은 `values: "raw"`, `header: true`, `bom: true`, `delimiter: ","`, `lineEnding: "\r\n"`, `sanitizeFormula: true`다. 수식 방지 옵션은 위험 문자로 시작하는 문자열 헤더와 값에 작은따옴표를 앞에 붙인다.

```ts
import {downloadCsv, HGridXWidget} from "@hgridx/core";

const download = document.createElement("button");
download.type = "button";
download.textContent = "CSV 다운로드";
const widget = new HGridXWidget(columns, store, {slots: {topLeft: download}});
download.addEventListener("click", () =>
  downloadCsv(widget.grid.exportCsv({values: "display"}), "주문목록.csv")
);
```

같은 방식으로 페이징 Widget에서는 현재 페이지를, Infinite Widget에서는 이미 누적된 행을 내보낼 수 있다. 내보내기는 동기 실행이다.

## 안전한 데이터 표시와 내보내기

기본 셀 표시는 입력을 HTML로 해석하지 않는다. `cellRenderCallback`, 사용자 편집기와 위젯 슬롯에서 신뢰할 수 없는 값을 표시할 때는 `textContent`나 DOM API를 사용한다.

스프레드시트에서 CSV를 열면 `=`, `+`, `-`, `@`로 시작하는 문자열을 수식으로 해석할 수 있다. 기본값인 `sanitizeFormula: true`는 앞에 공백이 있는 경우를 포함해 해당 헤더와 숫자 값이 아닌 필드에 작은따옴표를 붙인다. `sanitizeFormula: false`로 끌 때는 입력 값과 CSV를 여는 방식을 앱에서 관리한다.

## 독립 실행 예제

[README의 패키지 설치 절차](../README.ko.md#시작하기)를 따라 설치합니다. 각 예제는 README의 HTML에 연결된 `main.ts` 전체로 사용할 수 있습니다.

### 정렬과 필터

필터는 Store에 적재한 행을 검사합니다. 정렬을 추가해도 필터 결과를 유지합니다.

```ts
import {HGridXStore, HGridX} from "@hgridx/core";
import "@hgridx/core/style.css";

const store = new HGridXStore([
  {name: "Ada", score: 90},
  {name: "Grace", score: 95},
  {name: "Lin", score: 70},
], {score: "number"});
store.filterData(row => row.score >= 90);
store.setSort([{bind: "score", direction: "desc"}]);

const grid = new HGridX([{bind: "name"}, {bind: "score"}], store);
grid.mount(document.querySelector<HTMLElement>("#grid")!);
// Grace, Ada 순서로 표시됩니다.
```

### 셀 편집과 변경 행

점수 셀을 더블클릭하거나 선택 후 Enter를 눌러 편집합니다. 값이 저장되면 변경된 행을 읽을 수 있습니다.

```ts
import {HGridXStore, HGridX} from "@hgridx/core";
import "@hgridx/core/style.css";

const store = new HGridXStore([{name: "Ada", score: 90}], {score: "number"});
const grid = new HGridX([
  {bind: "name"},
  {bind: "score", editType: {type: "number", min: 0, max: 100}},
], store);
grid.on("editEnd", event => {
  if (event.changed) console.log(store.getUpdatedDataObject().updatedData);
});
grid.mount(document.querySelector<HTMLElement>("#grid")!);
```

### 로컬 페이징 Widget

메모리 배열을 페이지 단위로 표시합니다. 열에 `editType`을 지정하지 않습니다.

```ts
import {HGridXPagingWidget} from "@hgridx/core";
import "@hgridx/core/style.css";

const widget = new HGridXPagingWidget(
  [{bind: "name"}],
  [{name: "Ada"}, {name: "Grace"}],
  {pageSize: 1}
);
widget.mount(document.querySelector<HTMLElement>("#grid")!);
widget.setPage(2);
// Grace가 표시됩니다. 화면 제거 시 widget.destroy()를 호출합니다.
```

### 선택한 셀 조회

선택 결과는 0부터 시작하는 표시 행·열 좌표입니다. 정렬이나 필터를 바꾼 뒤에는 현재 표시 좌표로 다시 조회합니다.

```ts
import {HGridXStore, HGridX} from "@hgridx/core";
import "@hgridx/core/style.css";

const store = new HGridXStore([{name: "Ada", score: 90}, {name: "Grace", score: 95}]);
const grid = new HGridX([{bind: "name"}, {bind: "score"}], store);
grid.mount(document.querySelector<HTMLElement>("#grid")!);
grid.selectRange(0, 1, 1, 1);
const values = grid.getSelectedCells().map(([row, col]) => store.getValue(row, grid.getColumnBind(col)));
console.log(values); // [90, 95]
```

### CSV 내보내기

버튼을 눌러 현재 표시 순서의 커밋된 행을 다운로드합니다.

```ts
import {HGridXStore, HGridX, downloadCsv} from "@hgridx/core";
import "@hgridx/core/style.css";

const store = new HGridXStore([{name: "Ada", score: 90}]);
const grid = new HGridX([{bind: "name", text: "이름"}, {bind: "score", text: "점수"}], store);
const host = document.querySelector<HTMLElement>("#grid")!;
const button = document.createElement("button");
button.textContent = "CSV 다운로드";
button.addEventListener("click", () => downloadCsv(grid.exportCsv(), "scores.csv"));
host.before(button);
grid.mount(host);
```

## 행 상태

| HGridXStoreRowType | 의미 |
| --- | --- |
| O | 원본 |
| C | 신규 |
| U | 수정 |
| D | 삭제 |

## 기본 메시지 키

| 키 | 영어 기본 문구 |
| --- | --- |
| `sortAscApplied` | Sorted ascending. |
| `sortDescApplied` | Sorted descending. |
| `sortCleared` | Sort cleared. |
| `filterCleared` | Filter cleared. |
| `noFilterToClear` | No filter to clear. |
| `columnFixed` | Column fixed. |
| `columnUnfixed` | Column released. |
| `layoutRestored` | Initial column layout restored. |
| `columnReset` | Column settings reset. |
| `allColumnsReset` | All column settings reset. |
| `filterApplied` | Filter applied. |
| `clipboardCopied` | Copied to clipboard. |
| `clipboardCopyFailed` | Clipboard copy failed. |
| `invalidNumber` | Enter a decimal number. |
| `invalidDate` | Invalid date format. |
| `valueOutOfRange` | Value is outside the allowed range. |
| `invalidFormat` | Invalid input format. |
| `grid` | Data grid |
| `noData` | No data available |
| `column` | Column |
| `columnOptions` | Column options |
| `columnOptionsFor` | Column options: {column} |
| `columnFilter` | {column} filter |
| `closeMenu` | Close header options menu |
| `sortGroup` | SORT |
| `filterGroup` | FILTER |
| `fixedGroup` | FIX COLUMN |
| `defaultGroup` | DEFAULT |
| `sortAsc` | ↑ ASC |
| `sortDesc` | ↓ DESC |
| `sortAscTitle` | Sort ascending |
| `sortDescTitle` | Sort descending |
| `sortedAsc` | Sorted ASC |
| `sortedDesc` | Sorted DESC |
| `clear` | Clear |
| `clearSort` | Clear sort |
| `filterAction` | Filter… |
| `filterActive` | Filter · Active |
| `fixColumn` | Fix to here |
| `unfixColumn` | Unfix |
| `restoreLayout` | Restore layout |
| `restoreLayoutTitle` | Restore initial column order, widths and fixed columns. Keep filters. |
| `resetColumn` | Reset column |
| `resetColumnTitle` | Restore this column's initial settings and clear its sort. Keep column order. |
| `resetAll` | Reset all |
| `resetAllTitle` | Restore all column settings and clear sorting and filters. |
| `filterFor` | Filter: {column} |
| `filterLabel` | Filter |
| `close` | Close |
| `closeFilter` | Close filter values popup |
| `searchValues` | Search values |
| `selectAll` | Select all |
| `clearAll` | Clear all |
| `apply` | Apply |
| `more` | More |
| `blank` | (Blank) |
| `filterAppliedSummary` | Filter applied: {conditions} |
| `filterText` | Contains text ({values}) |
| `filterValues` | Selected values ({values}) |
| `filterAnd` |  and  |
| `filterOr` |  or  |
| `openFilter` | Open filters |
| `exportCsv` | Export CSV |
| `exportCsvConfirm` | Download the CSV file? |
| `exportCsvOk` | OK |
| `exportCsvCancel` | Cancel |
| `exportCsvStarted` | CSV download started. |
| `exportCsvFailed` | Could not export CSV. |
| `hideFilter` | Close filters |
| `filtersOpened` | Filters opened. |
| `filtersClosed` | Filters closed. |
| `paging` | Local pagination |
| `remotePaging` | Remote pagination |
| `first` | First |
| `previous` | Previous |
| `next` | Next |
| `last` | Last |
| `pageSize` | Rows per page |
| `pageNotice` | Sorting and filtering apply only to this page |
| `loadingRegion` | Incremental data loading |
| `loading` | Loading |
| `loadFailed` | Could not load data |
| `loadDone` | All data loaded |
| `loadPaused` | Automatic loading paused |
| `retry` | Retry |
| `loadMore` | Load more |
| `loaded` | Loaded {count} |
| `total` | 전체 행 |
| `count` | 선택 셀 |
| `sum` | SUM |
| `avg` | AVG |
