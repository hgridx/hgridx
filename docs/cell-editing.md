# 셀 편집 사용법과 계약

[English](en/cell-editing.md)

편집은 브라우저 메모리의 Store 값을 수정한다. 쓰기 검증은 `store.on("beforeValueChange", listener)`로 등록하며 첫 `false` 또는 예외에서 후속 검증을 중단한다. 각 listener는 등록 순서로 독립된 얕은 payload를 받는다. 중첩 쓰기·예외의 동작은 [HGridXStore](usage.md#hgridxstore)와 [Store 이벤트](usage.md#store-이벤트)를 참조한다.

## 기본 사용

```ts
import {HGridX, HGridXStore} from "@hgridx/core";

const store = new HGridXStore([{name: "Kim", score: 10, active: true}]);
const grid = new HGridX([
  {bind: "name", editType: {type: "text", maxLength: 20}},
  {bind: "score", editType: {type: "number", min: 0, max: 100}},
  {bind: "active", editType: "checkbox"}
], store);
grid.mount(wrapper);
grid.startEdit(0, 0);
grid.commitEdit(); // 성공·정상 무변경 true, 거부·세션 중단·편집 없음 false
grid.cancelEdit();
```

예제는 [시작하기](../README.ko.md#시작하기)에서 패키지를 설치한 앱을 기준으로 한다.

bind는 Store에 등록돼 있어야 한다. 좌표는 현재 표시 row/column index이며 editType이 없는 셀은 편집하지 않는다. 잘못된 좌표·숨김 열·mount 전·destroy 후 진입은 false다. 같은 셀 재진입은 유지하고 다른 셀은 기존 commit 성공 후 진입한다. factory가 null이면 진입하지 않으며 editStart/editEnd를 내지 않는다.

text/number/date/custom은 더블클릭·Enter·F2 또는 `startEdit()`으로 편집을 시작한 뒤 입력한다. 선택 상태의 한글·영문·숫자·IME Process/229 입력은 편집을 시작하지 않고 Store 값·편집 이벤트·dimmed를 변경하지 않는다. 선택 상태의 focus는 Grid root에 유지하며 입력 대기용 숨은 input은 만들지 않는다.

편집이 시작되면 기존 값을 선택한다(native date input은 브라우저 입력 UX를 따른다). 한글 조합과 다음 글자 입력은 같은 editor input에서 처리한다. 조합 중 isComposing/keyCode 229인 keydown은 저장하지 않고, 조합 완료 후 일반 Enter는 commit한다. 실제 OS에서 Enter 한 번으로 최종 글자 확정과 commit이 전달되는 동작은 허용하며 두 번째 Enter를 강제하지 않는다. Escape는 기존 취소 규칙을 유지한다. 편집 중 Tab과 Shift+Tab은 값을 확정한 뒤 표시 순서상 다음 또는 이전 편집 셀을 연다. 같은 행에 대상이 없으면 인접 행을 탐색한다. 숨겨진 열, 선택 불가 열, 읽기 전용 셀과 즉시 값이 토글되는 체크박스는 건너뛴다. 확정이 거부되면 현재 편집기를 유지하고, 이동할 셀이 없으면 편집만 종료한다. 편집 중이 아니어도 현재 셀이 편집 가능하면 Tab과 Shift+Tab으로 다음 또는 이전 편집 셀을 열 수 있다. 읽기 전용 셀이 선택되어 있거나 선택이 없으면 편집을 시작하지 않는다. 사용자 editor가 keydown을 stopPropagation하면 그 키를 처리하지 않는다.

checkbox는 기존 input 클릭·선택 셀의 Space 토글을 유지한다. 프로그램이 명시적으로 호출하는 `startEdit(row, col, initialInput)`의 초기 문자열 계약도 유지한다. 문자 키에 의한 자동 진입을 다시 켜는 옵션은 제공하지 않는다.

## 값과 검증

기본 text·number editor는 `initialInput` 없이 진입한 뒤 input 문자열이 최초 표시 문자열과 같으면 원래 Store 값을 반환한다. 입력을 바꾸지 않고 닫으면 줄바꿈·숫자/boolean/Date 참조·숫자 문자열 표현을 보존하고 setValue 없이 changed=false로 끝난다. 명시적 initialInput은 새 입력으로 처리한다. text input에서 줄바꿈 문자열을 실제로 수정하면 브라우저 input 특성상 줄바꿈은 사라진다. 실제로 바뀐 입력은 기존 값 규칙과 Store 타입 변환을 거친다.

Store number 타입의 checkbox는 null/undefined에서 1로 토글하고 이후 0/1을 오간다. Grid는 mount·열 정의 변경/복원·`load` 알림 때 열 bind를 `store.registerBinds()`로 등록한다. 빈 Store의 addRow와 첫 행에 없는 속성도 편집할 수 있으며 뒤 행에 있는 값은 표시된다.

더블클릭 1회의 편집 진입 판단에서 함수형 `editType`은 한 번만 평가하고 그 설정으로 편집을 시작한다. 예외는 error(editType) 1회로 보고하고 진입하지 않는다. checkbox는 beforeEditStart·화면 노출·토글 전에 진입을 차단하며 cellDblClick callback은 유지한다. 렌더링과 Store 갱신에 필요한 별도 설정 평가는 이 진입 판단 횟수에 포함하지 않는다.

validate → getValue → 변경한 값의 공통 규칙 → Store 선언 타입 변환 → setValue → 실제 Store 값 표시 → 종료 순서다. validate의 false 또는 문자열은 거부이며 문자열은 메시지다. 무변경도 사용자 validate 거부를 존중하고 공통 열 규칙만 생략한다.

- text: 빈 문자열, maxLength, 최종 pattern을 사용한다. pattern은 입력 도중에 적용하지 않는다. RegExp는 독립 복사로 검사하여 global/sticky의 lastIndex를 공유하지 않는다.
- number: 유한한 10진수만 허용한다. 지수·16진수·Infinity는 거부한다. 빈 값·마이너스·점·마이너스점은 null이다. min/max는 commit에서 검사한다.
- date: YYYY 또는 YY, MM, DD 각 1회와 숫자가 아닌 구분자를 사용한다. YY는 2000~2099다. 윤년과 실제 날짜를 검사하며 빈 값은 null이다. native input의 change에서 자동 저장하지 않는다. 변환할 수 없는 기존 값은 진입을 거부한다.
- checkbox: input 클릭 또는 active cell의 Space로 토글한다. dblclick 이벤트는 토글하지 않으며 input 더블클릭의 두 click은 각각 토글하므로 최종 값은 원래대로다. 편집 가능 셀은 Store boolean 규칙으로 표시한다. boolean·숫자·1/0 문자열·true/false 문자열 쌍을 유지하며 null/undefined는 true로 토글한다. Store 선언 타입이 최종 저장 형태를 결정한다. 표시 전용 checkbox는 Boolean(value)를 유지한다.

null과 빈 문자열은 동등하다. 정규화 후 같은 값은 setValue를 생략하고 changed=false로 정상 종료한다. Store 거부는 편집 유지이며 checkbox는 표시를 Store에 맞추고 editReject 후 cancel 종료한다. 저장 후 알림 예외는 error(setValue)를 내고 실제 저장값으로 종료한다. 완료한 Store 쓰기는 되돌리지 않는다.

custom getValue의 undefined는 빈 값으로 취급하며 최종 저장 형태는 Store 타입을 따른다. 기본 number editor의 잘못된 새 입력은 원문을 공통 규칙에 전달해 `invalidNumber`로 거부하고 편집을 유지한다. 기존 잘못된 값은 수정하지 않으면 그대로 종료할 수 있다.

invalidNumber=숫자, invalidDate=날짜, valueOutOfRange=범위, invalidFormat=입력 형식이다. `ko`와 `en` 메시지 카탈로그와 기존 toast handler를 사용한다.

## Combo 편집

`editType: "combo"`는 열의 [코드 목록](usage.md#코드-목록과-combo)에서 HTML `<select>`를 생성한다. 표시 타입은 독립적으로 지정한다. 목록이 비어 있으면 기본 combo 편집기는 열리지 않는다.

편집기는 현재 코드와 일치하는 항목을 선택하고 확정 시 그 항목의 코드를 반환한다. 이름이 같은 항목에는 코드를 덧붙여 구별한다. 미등록 값과 빈 값은 다른 항목을 고르기 전까지 유지된다. 숫자와 문자열의 구분은 편집기의 반환값까지 보존되며, Store에 선언한 타입이 있으면 최종 저장값에 그 타입 변환이 적용된다. 한 열에 숫자와 문자열 코드를 함께 저장하려면 해당 bind에 Store 타입을 선언하지 않는다.

확정·검증·취소와 Tab 이동은 기존 편집 세션을 따른다. 목록을 바꾸는 열 정의 갱신은 진행 중인 편집을 취소한다.

## Editor factory와 registry

```ts
import {createTextEditor, type HGridXEditorFactory} from "@hgridx/core";

const companyText: HGridXEditorFactory = params => {
  const editor = createTextEditor(params)!;
  // params.options에는 type/editor를 뺀 shallow-frozen 옵션이 들어간다.
  // element를 감싸거나 카운터·placeholder·입력 UX를 추가할 수 있다.
  return editor;
};
HGridX.registerEditor("text", companyText); // 기본 text 교체
HGridX.unregisterEditor("text");           // 내장 기본 editor 복원
```

우선순위는 column의 custom factory → 생성자 editors → 전역 registry → 내장 기본 editor다. checkbox/custom/빈 이름과 함수가 아닌 등록은 TypeError다. 미등록 이름은 Grid마다 이름별 error(editType)를 한 번만 내며 편집하지 않는다. 등록 변경은 진행 중 세션에 적용하지 않는다.

factory는 HTMLElement와 동기 getValue를 반환한다. value는 표시 포맷을 적용하기 전의 현재 Store 값이며 편집한 값도 반영한다. rowData는 편집 진입 시 현재 행의 최상위 속성을 복사한 shallow-frozen snapshot(`Readonly<T>`)이다. 최상위 속성 대입은 strict mode에서 TypeError, 비 strict mode에서는 무시되며 Store는 변경되지 않는다. 중첩 객체와 value의 객체 참조는 공유한다. store는 live 참조이며 쓰기는 setValue로 수행한다. focus·validate·containsTarget·destroy는 선택적이다. factory와 getValue는 동기 함수다.

body popup은 containsTarget을 구현하고 destroy에서 DOM·listener를 정리해야 한다. popup 선택 시 params.commit(), 취소 시 params.cancel()을 호출할 수 있다. factory 실행 중 commit은 진입 완료 전이므로 false이고 cancel은 진입을 중단한다. 예전 세션의 보관한 commit/cancel은 새 세션에 영향을 주지 않는다.

## 종료·이벤트·cleanup

`setEnabled(false)`는 현재 편집을 취소하고 렌더된 checkbox를 disabled로 만든다. 비활성 중 redraw/Store 갱신으로 만든 checkbox도 disabled이므로 native 클릭으로 표시만 바뀌지 않는다. 다시 활성화하면 표시 전용/편집 가능 여부에 따라 복원한다.

overlay 편집 중에는 Grid에 아주 옅은 dimmed를 표시하고 editor는 밝게 유지한다. 시각 효과만 적용하므로 바깥 클릭 저장·스크롤·popup 동작은 유지한다. checkbox 직접 토글에는 표시하지 않는다. 기본 농도는 6%이며 `--hgx-edit-dim-color`으로 색·농도를 바꾸거나 transparent로 끌 수 있다.

바깥 pointerdown capture에서 commit한다. editor·containsTarget의 대상·실제 스크롤바 영역은 제외한다. viewport의 행 아래 빈 영역을 클릭하면 commit한다. viewport 자체가 target일 때 client 영역과 포인터 좌표를 비교하여 스크롤바·테두리를 제외하며 CSS로 확대·축소된 크기와 왼쪽 스크롤바 위치도 반영한다. 거부하면 해당 pointer와 호환 mousedown/click을 차단하고 editor focus를 유지한다. 외부 클릭 성공은 외부 focus를 보존하고 내부 클릭·키보드 종료는 editor 또는 popup을 제거하기 전에 Grid로 focus를 옮긴다.

일부라도 보이는 셀은 편집을 유지한다. 세로 화면 또는 일반 열의 fixed 영역 뒤까지 완전히 벗어나면 commit하며 거부 시 셀을 다시 노출한다. DOM recycling·일반 redraw는 세션을 유지하고 열 구조·폭·bind 변경은 cancel한다. 같은 셀의 외부 값 변경은 cancel, 다른 셀 변경은 유지하되 함수형 editType이 바뀌면 cancel한다. load/viewChanged/batchChanged와 grid.setEnabled(false)는 cancel한다. Store 알림 중지 중의 변경은 재개 알림에서 확인한다.

함수형 editType은 type·옵션 key 집합·값으로 변경을 판정한다. RegExp는 source와 flags가 같으면 같은 설정이며 lastIndex는 비교하지 않는다. editor 및 함수 옵션은 참조로 비교하므로 factory는 함수형 editType 밖에서 선언해 같은 참조를 반환한다. 다른 객체 옵션도 참조로 비교한다. 함수 소스 문자열은 비교하지 않는다.

beforeEditStart는 false로 차단한다. handler 예외도 진입을 차단하고 원래 error 객체를 `error(source: beforeEditStart)`로 1회 알리며 startEdit은 false를 반환한다. 이때 이후 beforeEditStart handler·factory·편집 시작/종료 이벤트·Store 쓰기는 실행하지 않는다. 기존 error handler 격리·이벤트 비활성화·destroy 정책을 따른다. 진입 후 editStart, 종료 후 editEnd(reason/changed/oldValue/newValue)를 보낸다. 실제 Store 값을 payload에 사용한다. editReject는 invalid 또는 rejected다. callback마다 세션 유효성을 재확인하고 중첩 commit을 차단한다.

getValue/validate 예외는 error(editor)와 editReject(invalid), containsTarget 예외는 error(editor)와 클릭 차단이다. factory/focus 실패는 정리 후 진입 실패다. 일반 종료의 destroy 예외는 error(editor)를 내고 나머지 cleanup을 완료한다. Grid.destroy는 먼저 종료 상태를 설정하고 이벤트·Store 쓰기 없이 editor·popup·listener·frame·구독·observer를 정리한다.

## editEnd 뒤 다음 행 자동 편집

commit 처리 중 발생하는 `editEnd` handler 안에서 동기 `startEdit()`은 재진입 방어로 false를 반환한다. 다음 행 자동 편집은 commit이 끝난 뒤 microtask로 미룬다. 마지막 행·destroy 후·잘못된 좌표는 기존처럼 false이며, 다른 handler가 시작한 편집을 덮어쓰지 않도록 현재 세션도 확인한다. 취소가 아닌 정상 commit 종료에만 적용하는 예시다.

```ts
grid.on("editEnd", event => {
  if (event.reason !== "commit" || typeof event.row !== "number" || typeof event.col !== "number") return;
  const nextRow = event.row + 1, col = event.col;
  queueMicrotask(() => {
    if (!grid.isEditing()) grid.startEdit(nextRow, col);
  });
});
```

## React/Vue 연결 예시

framework dependency는 core에 포함하지 않는다. 아래는 앱이 제공하는 factory의 형태이며 framework consumer 실행 검증은 별도다. getValue는 동기로 현재 입력값을 반환해야 한다.

```tsx
// 앱 코드: React의 mount는 factory가 반환하기 전에 완료한다.
import {createRoot} from "react-dom/client";
import {flushSync} from "react-dom";
const reactEditor = params => {
  const element = document.createElement("div");
  const root = createRoot(element);
  let value = String(params.value ?? "");
  flushSync(() => root.render(<input defaultValue={value}
    onChange={event => { value = event.currentTarget.value; }} />));
  return {element, getValue: () => value,
    focus: () => element.querySelector("input")?.focus(),
    destroy: () => root.unmount()};
};
```

```ts
// 앱 코드: Vue도 동기 factory와 동기 getValue 계약을 사용한다.
import {createApp, h} from "vue";
const vueEditor = params => {
  const element = document.createElement("div");
  let value = String(params.value ?? "");
  const app = createApp({render: () => h("input", {value,
    onInput: event => { value = event.target.value; }})});
  app.mount(element);
  return {element, getValue: () => value,
    focus: () => element.querySelector("input")?.focus(),
    destroy: () => app.unmount()};
};
```

행 폼 Dialog는 beforeEditStart에서 false를 반환한 뒤 앱에서 연다. 행 단위 입력과 검증 흐름은 앱이 관리한다.
