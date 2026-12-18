# 공개 CSS 변수

[English](en/css-variables.md)

변수는 wrapper 또는 상위 요소에서 지정한다. 색상·폰트·핀 변수는 CSS 상속으로 동적으로 반영되며 DOM 재생성을 요구하지 않는다. 값의 CSS 문법·범위는 사용자가 책임진다.

| 공개 변수 | 기본값·의미 |
| --- | --- |
| `--hgx-*` | 기본색 → 생성 theme 팔레트 → 공개 변수 우선. 전체 색상 이름은 [테마 표](theme.md#css-변수와-우선순위) 참조 |
| `--hgx-edit-background-color`, `--hgx-edit-text-color` | 편집창 배경·글자. 없으면 background/text 계열 상속 |
| `--hgx-edit-dim-color` | overlay 편집 중 음영; 기본 rgb(15 23 42 / 6%) |
| `--hgx-focus-ring-color` | focus의 18%와 투명 혼합 |
| `--hgx-font-family` | 상위 요소 글꼴 상속. 웹폰트 로드는 사용자 책임 |
| `--hgx-font-weight-header` | 기본 600 |
| `--hgx-font-weight-cell` | 기본 상속 |
| `--hgx-font-size` | 기본 13px; root와 이를 상속하는 본문 글자 |
| `--hgx-font-size-header` | 기본 14px; Header 글자 |
| `--hgx-cell-padding-inline` | 기본 8px; 셀 좌우 padding |
| `--hgx-header-padding-inline` | Header 좌우 padding; 셀 padding → 8px fallback |
| `--hgx-overscroll-behavior` | 그리드 본문과 필터 팝업 레이어에 적용된다. `auto`는 상위 스크롤로 이어지고 `contain`은 차단한다 |
| `--hgx-header-background-color` | Header 배경. 공통 `--hgx-surface-background-color`를 fallback으로 사용 |
| `--hgx-surface-background-color` | 버튼·컨트롤 배경과 Header의 공통 fallback |
| `--hgx-fixed-pin-size` | 10px; 윤곽선 핀의 폭·높이 |
| `--hgx-fixed-pin-opacity` | 0.5; 0~1 농도 |
| `--hgx-fixed-pin-offset-top` | 3px; Header 위쪽 여백 |
| `--hgx-fixed-pin-offset-right` | 6px; 오른쪽 여백. 같은 Header의 옵션 버튼은 추가 여백 확보 |

핀 색은 currentColor이므로 선택 Header 글자색을 따른다. 핀을 끄려면 생성 옵션 showFixedHeaderIndicator:false를 사용하거나 농도를 0으로 지정한다.

예를 들어 `.report-page { --hgx-overscroll-behavior: auto; }`를 지정하면 그 화면의 Core Grid와 Widget에 적용된다. 변수를 생략하면 그리드 본문은 `allowScrollChaining: true`일 때 `auto`, 그 외에는 `contain`을 사용한다. 필터 팝업 레이어의 기본값은 `contain`이다.

글자 크기와 padding을 바꿔도 rowHeight/headerHeight는 자동으로 바뀌지 않는다. 행·Header 높이는 JS 옵션으로 지정한다. 팝업 등 자체 글자 크기가 있는 요소는 root 크기를 상속하지 않을 수 있다.

Header 배경은 공개 `--hgx-header-background-color` → 공개 `--hgx-surface-background-color` → 생성 Header 색 → 생성 surface 색 → 기본색 순서다. JS 색상 키는 camelCase이며 공개 CSS 변수는 `--hgx-` 뒤에 kebab-case로 적는다. 예를 들어 `selectionBackgroundColor`는 `--hgx-selection-background-color`다.

선택 상태는 selectionBackgroundColor/selectionTextColor 옵션 → 공개 선택 색상 변수 → 생성 theme → 기본색 순서다. 열의 color와 backgroundColor 콜백은 기본 셀 테마보다 우선하며 선택 강조가 그 위에 적용된다.

`--hgx-theme-*`, `--hgx-option-selection-*`, `--hgx-toast-header-offset`, `--hgx-row-height`, `--hgx-edit-dim-x/y/width/height`는 Core 소유 내부 변수다. 사용자가 직접 변경하면 계산과 표시가 불일치할 수 있다. 행·Header 높이는 rowHeight/headerHeight 옵션, 열 폭은 width/setColumnWidth, overscan은 overscanRows를 사용한다.
