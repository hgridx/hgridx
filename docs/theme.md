# 색상 테마와 글씨 두께·폰트

[English](en/theme.md)

## 폰트

`theme.fontFamily` 또는 `setTheme({fontFamily: '"Pretendard", sans-serif'})`로 CSS font-family 목록을 지정한다. 폰트만 지정할 수 있으며, 앞뒤 공백을 제거한 비어 있지 않은 문자열을 받는다. 빈 문자열·공백만 있는 문자열·문자열이 아닌 값은 TypeError로 거부하고 기존 테마를 유지한다. CSS 문법 해석과 실제 폰트 선택은 브라우저가 담당한다. 웹폰트 파일은 소비 페이지에서 직접 로드하며 Grid는 다운로드하지 않는다.

글꼴은 공개 CSS 변수 `--hgx-font-family`, 테마의 `fontFamily`, 상위 요소 글꼴 상속 순으로 적용한다. 페이지에 글꼴 지정이 없으면 브라우저 기본 글꼴을 사용한다. 페이지와 다른 글꼴을 쓰려면 테마에 지정하거나 `.my-grid { --hgx-font-family: "맑은 고딕", sans-serif; }`처럼 공개 변수에 글꼴 목록을 넣는다. `--hgx-font-family: inherit`은 부모의 같은 변수 값을 상속한다. Header·본문·빈 화면·필터 입력·옵션 메뉴·팝업·알림·기본 편집 입력은 Grid 루트의 글꼴을 따른다. 사용자 custom editor의 글꼴은 소비자가 관리한다.

`setTheme()`은 테마 전체를 교체한다. 폰트를 생략하면 생성 폰트가 해제되고 사용자 CSS 폰트는 유지된다. 테마 변경은 열린 팝업과 입력 포커스를 보존한다. 글씨 두께는 행 높이와 열 너비를 바꾸지 않는다.

## 계약과 사용법

5종 프리셋 또는 HEX 기본색으로 밝은 배경용 팔레트를 생성한다. 개별 색상은 공개 CSS 변수로 조절하고, 테마 설정을 저장하거나 복원하는 일은 앱에서 맡는다.

```ts
import {HGridX} from "@hgridx/core";

const grid = new HGridX(columns, store, {
  theme: {preset: "teal", headerFontWeight: 600, cellFontWeight: 400}
});
grid.mount(wrapper);
grid.setTheme({primaryColor: "#7C3AED", headerFontWeight: 700, cellFontWeight: 500});
grid.setTheme(); // 생성 테마와 두께 해제. 사용자 CSS와 기존 기본값으로 복귀.
```

`blue=#2563EB`, `teal=#0F766E`, `indigo=#4F46E5`, `violet=#7C3AED`, `slate=#475569`를 제공한다. `primaryColor`는 불투명 `#RGB` 또는 `#RRGGBB`이며 6자리 대문자로 정규화한다. `preset`과 `primaryColor`를 함께 지정하면 `primaryColor`가 우선한다. API 두께 타입은 number이며 1~1000 범위의 유한한 숫자를 소수 포함 허용한다. 예를 들어 425·610·425.5를 반올림 없이 CSS 변수로 전달한다. 문자열·NaN·Infinity·범위 밖 값은 TypeError로 거부하며 기존 설정을 유지한다. 실제 표시 굵기는 폰트와 브라우저가 결정한다. 두께만 지정해도 된다. Header 기본 두께는 600, 본문 기본값은 상속이다. 본문 두께는 cell/empty에만 적용하며 팝업·입력·버튼으로 전파하지 않는다.

`setTheme()`는 전체 교체다. undefined와 빈 객체는 해제다. 잘못된 값과 알 수 없는 필드는 TypeError로 거부하며 부분 적용하지 않는다. 입력 객체를 보관하거나 변경하지 않는다. mount 전 설정은 mount 때 반영한다. destroy 후 호출은 아무 작업도 하지 않는다. wrapper 스타일·Store·다른 Grid를 변경하지 않고, DOM 재생성 없이 열린 팝업과 이후 생성되는 요소에도 적용한다.

## CSS 변수와 우선순위

공개 변수와 Core 내부 변수의 구분, 핀 크기·농도·위치 변수는 [CSS 변수 안내](css-variables.md)를 따른다. 아래 핀 수치는 기본값이며 wrapper의 공개 변수로 동적으로 바꿀 수 있다.

editor도 생성 테마를 따른다. 배경은 `--hgx-edit-background-color` → `--hgx-background-color` → `--hgx-theme-background-color` → 기본 흰색, 글자는 `--hgx-edit-text-color` → `--hgx-text-color` → `--hgx-theme-text-color` → 기본 글자색 순서다. inset 테두리는 `--hgx-focus-color` → `--hgx-theme-accent-color` → 기본 파랑 순서다. 공개 override가 생성 테마보다 우선하고 열린 editor에도 적용된다.


기존 기본색 → 메인 색상으로 생성한 팔레트 → 사용자 CSS 변수 순서다. 일반 셀의 color/backgroundColor 및 callback은 기본 테마보다 우선한다. 선택 상태에서는 기존 선택 강조가 우선하며 selectionBackgroundColor/selectionTextColor 옵션은 테마와 공개 선택 색상 변수보다 우선한다.

```css
.my-grid {
  --hgx-surface-background-color: #f0fdfa; /* 버튼·컨트롤, Header fallback */
  --hgx-selection-background-color: #ccfbf1;
  --hgx-selection-text-color: #134e4a;
  --hgx-font-weight-header: 700;
  --hgx-font-weight-cell: 500;
}
```

사용자 변수는 wrapper/상위 요소 또는 Grid root에 지정한다. 생성값은 단독 Grid의 root에 `--hgx-theme-*` 내부 변수로 저장한다. Widget에서는 필터 버튼과 하단 집계가 팔레트를 공유하도록 Widget root에 저장한다. Widget의 필터와 집계까지 재정의하려면 공개 변수를 Widget 또는 상위 요소에 지정한다. 해제 시 Grid가 주입한 내부 변수만 제거한다. `--hgx-theme-*`는 내부 구현용이며 직접 변경하지 않는다.

| JS 색상 키 | 공개 CSS 변수 (`--hgx-` 뒤 이름) |
| --- | --- |
| `backgroundColor` | `background-color` |
| `textColor` | `text-color` |
| `mutedTextColor` | `muted-text-color` |
| `headerTextColor` | `header-text-color` |
| `inverseTextColor` | `inverse-text-color` |
| `headerBackgroundColor` | `header-background-color` |
| `summaryBackgroundColor` | `summary-background-color` |
| `surfaceBackgroundColor` | `surface-background-color` |
| `hoverBackgroundColor` | `hover-background-color` |
| `pressedBackgroundColor` | `pressed-background-color` |
| `borderColor` | `border-color` |
| `strongBorderColor` | `strong-border-color` |
| `controlBorderColor` | `control-border-color` |
| `iconColor` | `icon-color` |
| `accentColor` | `accent-color` |
| `strongAccentColor` | `strong-accent-color` |
| `softAccentColor` | `soft-accent-color` |
| `accentBorderColor` | `accent-border-color` |
| `selectionBackgroundColor` | `selection-background-color` |
| `selectionTextColor` | `selection-text-color` |
| `selectionHeaderBackgroundColor` | `selection-header-background-color` |
| `selectionHeaderTextColor` | `selection-header-text-color` |
| `focusColor` | `focus-color` |
| `toastBackgroundColor` | `toast-background-color` |
| `disabledTextColor` | `disabled-text-color` |
| `scrollbarThumbColor` | `scrollbar-thumb-color` |
| `scrollbarTrackColor` | `scrollbar-track-color` |

고정 열은 Header 오른쪽 위의 10px 윤곽선 핀으로 표시한다. 위에서 3px, 오른쪽에서 6px 안쪽이며 Header 옵션 버튼이 같은 셀에 있으면 버튼 왼쪽으로 옮긴다. 핀은 제목 배치 공간을 차지하지 않고 클릭을 받지 않는다. 배경은 일반 Header와 같고 선택 배경도 동일하게 적용한다. 핀은 글자색과 50% 농도로 선택 전후 모두 유지된다. 마지막 표시 고정 열에서 끝나는 Header의 오른쪽 1px 경계선은 strong-border를 사용한다. 본문에는 고정 빗금이나 추가 경계 강조를 넣지 않는다. `showFixedHeaderIndicator: false`이면 핀과 경계 강조도 해제하며 sticky 동작은 유지한다.

`--hgx-focus-ring-color`은 최종 focus의 18%와 투명을 혼합한다. 생성 테마가 없으면 각 기존 색상을 fallback으로 사용한다. 글씨 두께는 `--hgx-font-weight-header`, `--hgx-font-weight-cell`이다.

Header 배경은 `--hgx-header-background-color` → `--hgx-surface-background-color` → `--hgx-theme-header-background-color` → `--hgx-theme-surface-background-color` → 기존 기본색 순서다. Header 전용 override는 버튼을 바꾸지 않는다. headerBackgroundColor와 surfaceBackgroundColor의 생성색은 기존 Header·버튼 공통색과 동일하다. 글자 크기·padding 변수는 [CSS 변수 안내](css-variables.md)를 따르며 행·Header 높이를 자동 변경하지 않는다.

## 생성 규칙

혼합은 8-bit sRGB 채널별 선형 보간 후 Math.round 한 번으로 계산한다. primaryColor 원본과 보정 accent를 구분한다. `primaryColor`에 검정을 1% 단위로 혼합하며 흰색과 대비가 5:1 이상인 첫 색상을 accent로 사용한다. 메인 색상은 밝은 배경용 색조의 기준이며 배경 자체를 메인 색상으로 채우는 옵션이 아니다.

| 역할 | 혼합 대상과 비율 |
|---|---|
| 배경 / 반전·선택 글자 | 흰색 고정 |
| 본문 / 보조 글자 / Header 글자 | primaryColor + 검정 85% / 65% / 80% |
| Header / hover / 누름 배경 | primaryColor + 흰색 95% / 90% / 82% |
| 테두리 / 강한 테두리 / 입력 테두리 | primaryColor + 흰색 72% / 40% / 60% |
| 아이콘 | primaryColor + 검정 60% |
| 강한 강조 / 옅은 강조 / 강조 테두리 | accent + 검정 15% / primaryColor + 흰색 94% / 55% |
| 선택 배경 / 선택 Header 배경 / 글자 | accent / primaryColor + 흰색 85% / primaryColor + 검정 80% |
| focus / 알림 배경 | accent / primaryColor + 검정 80% |
| 비활성 글자 / 스크롤 손잡이 / 배경 | primaryColor + 흰색 40% / 55% / 97% |

`createHGridXTheme()`는 DOM 없이 primaryColor·colors·variables를 반환한다. 반환 객체는 호출마다 독립적이다. `HGRIDX_THEME_PRESETS`, `HGRIDX_THEME_COLOR_VARIABLES`와 색상 대비 계산 함수 `getHGridXColorContrast()`도 export한다. 생성된 본문/Header/선택/Header 선택/알림 글자 대비 4.5:1 이상과 focus의 인접 밝은 배경 대비 3:1 이상을 검사한다. 사용자 CSS의 대비는 앱에서 확인한다.

## Grid 역할 선택자

| 요소 | 선택자 |
| --- | --- |
| 배치 컨테이너 | `.hgx__table` |
| 헤더 그룹과 제목 셀 | `.hgx__head`, `.hgx__header-cell` |
| 데이터 행과 셀 | `.hgx__data-row`, `.hgx__cell` |
| 필터 행과 셀 | `.hgx__filter-row`, `.hgx__filter-cell` |
| 빈 데이터 안내 셀 | `.hgx__empty-cell` |

Grid 배치는 div 요소를 사용한다. 스타일은 역할·상태 class에 적용한다. 선택·활성·고정·반복 숨김은 각각 `.hgx__cell--selected`, `.hgx__cell--active`, `.hgx__cell--fixed`, `.hgx__cell--suppressed`로 구분한다. 전체 열 너비와 고정 열 배치는 Grid의 열 API로 갱신한다.
