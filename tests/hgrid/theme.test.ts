import assert from "node:assert/strict";
import test from "node:test";
import {createHGridXTheme, getHGridXColorContrast, HGRIDX_THEME_PRESETS, HGRIDX_THEME_COLOR_VARIABLES,
  type HGridXThemeOptions, type HGridXThemeColors} from "../../src/index.js";

test("five presets and direct HEX use the same deterministic palette", () => {
  for (const preset of Object.keys(HGRIDX_THEME_PRESETS) as Array<keyof typeof HGRIDX_THEME_PRESETS>) {
    const theme = createHGridXTheme({preset});
    assert.deepEqual(theme, createHGridXTheme({primaryColor: HGRIDX_THEME_PRESETS[preset]}));
    assert.equal(Object.keys(theme.colors).length, 27);
    assert.equal(Object.keys(theme.variables).length, 27);
    for (const [role, suffix] of Object.entries(HGRIDX_THEME_COLOR_VARIABLES)) {
      assert.equal(suffix, role.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`));
      assert.equal(theme.variables[`--hgx-theme-${suffix}`], theme.colors[role as keyof HGridXThemeColors]);
    }
    assert.equal(theme.colors.surfaceBackgroundColor, theme.colors.headerBackgroundColor);
  }
  assert.equal(createHGridXTheme({primaryColor: "#aBc"}).primaryColor, "#AABBCC");
  assert.deepEqual(createHGridXTheme({preset: "teal", primaryColor: "#fff"}), createHGridXTheme({primaryColor: "#FFFFFF"}));
  const blue = createHGridXTheme({preset: "blue"}).colors;
  assert.equal(blue.headerBackgroundColor, "#F4F7FE");
  assert.equal(blue.summaryBackgroundColor, "#F6F9FE");
  assert.equal(blue.selectionBackgroundColor, "#2563EB");
});

test("font families support CSS lists independently and reject empty or non-string values", () => {
  const fontFamily = '"Pretendard", "맑은 고딕", sans-serif';
  assert.deepEqual(createHGridXTheme({fontFamily: `  ${fontFamily}  `}).variables,
    {"--hgx-theme-font-family": fontFamily});
  assert.equal(createHGridXTheme({preset: "teal", fontFamily}).variables["--hgx-theme-font-family"], fontFamily);
  for (const value of ["", "  ", null, 123, [], true]) {
    assert.throws(() => createHGridXTheme({fontFamily: value} as HGridXThemeOptions), TypeError);
  }
});

test("generated palettes preserve text and focus contrast, including extreme primaries", () => {
  const samples = [...Object.values(HGRIDX_THEME_PRESETS), "#000000", "#FFFFFF", "#FFFF00", "#00FF00", "#FF0000", "#00FFFF", "#FF00FF"];
  for (let r = 0; r <= 255; r += 51) for (let g = 0; g <= 255; g += 51) for (let b = 0; b <= 255; b += 51) {
    samples.push("#" + [r, g, b].map(value => value.toString(16).padStart(2, "0")).join(""));
  }
  for (const primaryColor of samples) {
    const c = createHGridXTheme({primaryColor}).colors as HGridXThemeColors;
    for (const [foreground, background] of [[c.textColor, c.backgroundColor], [c.mutedTextColor, c.backgroundColor],
      [c.headerTextColor, c.headerBackgroundColor], [c.selectionTextColor, c.selectionBackgroundColor],
      [c.selectionHeaderTextColor, c.selectionHeaderBackgroundColor], [c.inverseTextColor, c.toastBackgroundColor]]) {
      assert.ok(getHGridXColorContrast(foreground, background) >= 4.5, `${primaryColor}: ${foreground}/${background}`);
    }
    assert.ok(getHGridXColorContrast(c.accentColor, "#FFFFFF") >= 5);
    for (const background of [c.backgroundColor, c.headerBackgroundColor, c.hoverBackgroundColor, c.selectionHeaderBackgroundColor]) {
      assert.ok(getHGridXColorContrast(c.focusColor, background) >= 3, `${primaryColor}: focus on ${background}`);
    }
  }
});

test("theme validation rejects malformed runtime inputs and unknown fields", () => {
  for (const value of [null, [], false, 1, "blue", {preset: "bad"}, {preset: "toString"}, {primaryColor: "red"},
    {primaryColor: "#1234"}, {primaryColor: "#12345678"}, {primaryColor: " #fff"}, {primaryColor: 123},
    {headerFontWeight: "600"}, {cellFontWeight: 1001}, {headerFontWeight: null}, {colors: {}},
    {preset: "bad", primaryColor: "#fff"}]) {
    assert.throws(() => createHGridXTheme(value as HGridXThemeOptions), TypeError, JSON.stringify(value));
  }
});

test("partial themes and independent results do not retain or mutate caller objects", () => {
  assert.deepEqual(createHGridXTheme().variables, {});
  assert.deepEqual(createHGridXTheme({}).variables, {});
  assert.deepEqual(createHGridXTheme({headerFontWeight: 700}).variables, {"--hgx-theme-font-weight-header": "700"});
  const input = Object.freeze({preset: "teal" as const, cellFontWeight: 500 as const});
  const first = createHGridXTheme(input), second = createHGridXTheme(input);
  first.colors.backgroundColor = "#000000";
  first.variables["--hgx-theme-background-color"] = "#000000";
  assert.equal(second.colors.backgroundColor, "#FFFFFF");
  assert.equal(second.variables["--hgx-theme-background-color"], "#FFFFFF");
  assert.equal(input.preset, "teal");
});

test("Header and cell weights preserve arbitrary finite numbers from 1 through 1000", () => {
  for (const weight of [1, 1.5, 350, 400, 425, 450, 500, 550, 600, 610, 650, 700, 800, 999.5, 1000]) {
    assert.deepEqual(createHGridXTheme({headerFontWeight: weight, cellFontWeight: weight}).variables, {
      "--hgx-theme-font-weight-header": String(weight), "--hgx-theme-font-weight-cell": String(weight)
    });
  }
  for (const weight of [-1, 0, 0.5, 1000.5, NaN, Infinity, -Infinity, "425", null, true]) {
    for (const field of ["headerFontWeight", "cellFontWeight"]) {
      assert.throws(() => createHGridXTheme({[field]: weight} as HGridXThemeOptions), TypeError);
    }
  }
});
