# 조회 행 추가와 Infinite Widget

[English](en/infinite-widget.md)

```ts
import {HGridXInfiniteWidget} from '@hgridx/core';
import '@hgridx/core/style.css';
type Row = {id: number; name: string};
const host = document.querySelector<HTMLElement>('#grid')!;
host.style.height = '400px';
const toolbar = document.createElement('div');
const reset = document.createElement('button');
reset.type = 'button';
reset.textContent = '처음부터';
toolbar.append('누적 조회 ', reset);
const widget = new HGridXInfiniteWidget<Row, number>([
  {bind: 'id', width: 100}, {bind: 'name', width: 220}
], {
  initialCursor: 0, limit: 50, threshold: 5, slots: {topLeft: toolbar},
  loader: async ({cursor = 0, limit, signal}) => {
    // 실제 HTTP 요청·cursor 해석은 호출 앱에서 구현한다.
    const result = await loadRowsFromApplication({offset: cursor, limit, signal});
    return {rows: result.rows, nextCursor: result.nextOffset, done: result.done, total: result.total};
  }
});
reset.addEventListener('click', () => widget.reset());
widget.mount(host);
await widget.loadMore(); // 중복 요청 방지; 수동 2묶음 이내 자동 fill 재개
await widget.retry();    // 오류 시 같은 cursor부터 재시도
const state = widget.getState(); // readonly loading/done/loaded/total/error/paused
widget.destroy(); // 요청 abort, 늦은 응답 무시, 내부 Store/Grid와 자체 자원 정리
```

`loadRowsFromApplication`은 앱이 제공하는 함수다. 배열에서 지정 범위를 잘라 반환하거나 앱의 데이터 요청 결과를 전달할 수 있다.

## 옵션과 데이터 범위

공통 `toolbar`·`footer`를 포함한 생성 옵션은 [Widget 안내](widgets.md#공통-옵션)를 따른다. 스크롤 체이닝은 `gridOptions.allowScrollChaining`으로 설정한다. callback에는 실제 HGridXInfiniteWidget<Row, Cursor>를 제공한다. 추가 옵션은 필수 loader, optional initialCursor, 양의 안전한 정수 limit(기본 50), 0 이상 안전한 정수 threshold(기본 5)다. threshold는 남은 논리 표시 행 수다.

응답은 rows 배열, boolean done, optional nextCursor/total이다. row는 object여야 하고 total은 누적 로딩 수 이상인 안전한 정수다. 배열은 복사하고 row 객체는 공유한다. done=true는 마지막이다. 한국어 UI의 공통 하단 집계는 `total` 값이 없으면 ‘전체 행 —’, 있으면 ‘전체 행 N’을 표시한다. 앱에서 누적 행 수를 표시하려면 `slots.bottomRight`에 요소를 넣고 `load` 이벤트의 `loaded` 값으로 갱신한다. 정렬·필터·선택·SUM/AVG는 누적 로딩된 데이터에만 적용한다. 서버 정렬/필터나 backend client를 Core에 추가하지 않는다.

조회 전용이므로 editType 선언은 거부하고 displayType checkbox는 허용한다. Core API로 나중에 편집을 추가하는 사용은 지원하지 않는다. grid는 readonly이며 mount/destroy는 Widget이 소유한다. `setFilterOpen()`은 필터 컨트롤을 열거나 닫는다. `redraw()`는 현재 Grid와 Widget을 다시 그리고, 다음 묶음이 필요한지 확인해 자동 로딩 조건을 충족하면 요청한다.

## 요청 수명과 예산

mount 후 실제 가시 범위가 존재하고 끝 근처이면 요청한다. 초기 요청을 포함해 자동 fill은 최대 2묶음이다. 앱의 `loadMore()` 또는 `retry()` 호출, 실제 세로 스크롤, 정렬·필터 변경은 새 예산을 시작한다. 단순 필터 UI 열림·resize는 예산을 다시 주지 않는다. 숨긴 host에서는 자동 요청하지 않는다. 화면을 못 채우거나 필터가 모두 제외하더라도 예산을 넘겨 반복하지 않는다.

동시에 요청 하나만 실행하며 loadMore/retry의 중복 호출은 같은 inFlight Promise를 공유한다. 앱은 `loadError` 이벤트 또는 `getState().error`로 오류를 확인하고 `retry()`로 재시도할 수 있다. 오류가 발생해도 데이터와 cursor는 유지한다. Promise는 상태 정리 후 resolve하므로 오류 확인에는 getState를 사용한다. 빈 rows+done=false는 진행 없음으로 정지하고 명시적 더 불러오기만 허용한다. done=true에서는 재개하지 않는다.

reset은 요청을 abort하고 세대를 바꿔 늦은 응답을 무시한다. cursor는 initialCursor, `total`은 `null`, `loaded`는 0으로 초기화한다. Header 조건·정렬·선택·스크롤은 지우고 필터 열림은 유지하며 새 제한 예산을 시작한다. destroy는 영구 종료다. signal을 무시하고 늦게 완료된 loader도 상태/DOM에 적용하지 않는다. 앱은 signal에 맞춰 자신의 HTTP/타이머/외부 자원을 정리한다.

append commit 뒤 일반 Store observer가 실패한 경우 이미 추가한 묶음은 되돌리거나 재요청하지 않는다. cursor와 loaded를 확정하고 오류 상태로 정지한다. 이후 retry는 다음 cursor를 사용한다.

## Core appendData

HGridXStore.appendData(readonly rows)는 조회 원본 O를 추가하며 기존 C/U/D·source index·타입·활성 정렬/필터를 보존한다. 새 자기 속성을 binds에 추가하며 loadData처럼 값 변환이나 업무 key 중복 제거를 하지 않는다. 입력 배열은 변경하지 않는다. predicate/getter 실패나 재진입 mutation은 후보 추가를 게시하지 않으며 이미 끝난 내부 변경은 유지한다.

조회 행 추가는 현재 정렬과 필터를 다시 적용하고 선택과 표시 위치를 갱신한다.

## 로딩 이벤트

```ts
const stopLoad = widget.on("load", ({addedCount, loaded, total, done}) => {
  console.log({addedCount, loaded, total, done});
});
const stopError = widget.on("loadError", ({error}) => console.error(error));
```

이벤트는 상태가 반영된 뒤 발생한다. 해제 함수를 호출하거나 Widget을 정리하면 등록이 제거된다.

## Core 가시 범위

grid.getViewportInfo()는 readonly `{visibleStartRow, visibleEndRowExclusive, viewRowCount}` 또는 null을 반환한다. overscan이 아닌 실제 보이는 논리 범위이며 큰 행의 비례 스크롤도 환산한다. mount 전·종료·숨김·가용 높이 0에서는 null이다. `viewportChange`의 event.viewport는 같은 형식이며 scroll/resize/Header/표시 행 변경 후 같은 값은 중복하지 않는다. 내부 DOM 높이로 끝을 추정할 필요가 없다.
