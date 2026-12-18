import assert from "node:assert/strict";
import {test} from "node:test";
import {HGridX} from "../../src/HGridX.js";
import {checkboxChecked, toggleCheckboxValue, resolveEditType, parseEditorDate, formatEditorDate, editRuleMessage, numberEditValue, equalEditValues, storedEditValue} from "../../src/editing/rules.js";
import {registeredEditor} from "../../src/editing/registry.js";

test("editing date formats strictly validate calendar dates and YY century", () => {
  assert.equal(parseEditorDate("24/02/29", "YY/MM/DD"), "2024-02-29");
  assert.equal(parseEditorDate("23/02/29", "YY/MM/DD"), null);
  assert.equal(parseEditorDate("1900-02-29"), null);
  assert.equal(parseEditorDate("2000-02-29"), "2000-02-29");
  assert.equal(parseEditorDate("0000-01-01"), null);
  assert.equal(parseEditorDate("20241130", "YYYYMMDD"), "2024-11-30");
  assert.equal(parseEditorDate("2024-1-01"), null);
  assert.equal(parseEditorDate("2024-01-01", "YYYY-MM-MM"), null);
  assert.equal(formatEditorDate("2026-11-09", "YY/MM/DD"), "26/11/09");
  assert.equal(formatEditorDate("1999-11-09", "YY/MM/DD"), null);
});
test("editing checkbox parsing preserves supported representations", () => {
  assert.equal(storedEditValue(toggleCheckboxValue(null), "number"), 1);
  assert.equal(storedEditValue(toggleCheckboxValue(1), "number"), 0);
  for (const value of [false, 0, "0", "false", " FALSE ", "", null, undefined]) assert.equal(checkboxChecked(value), false);
  for (const [a, b] of [[false, true], [0, 1], ["0", "1"], ["false", "true"], [null, true], [undefined, true]]) assert.equal(toggleCheckboxValue(a), b);
  assert.equal(toggleCheckboxValue("true"), "false");
});
test("editing decimal values and commit-only patterns", () => {
  for (const value of ["1e3", "0x10", "Infinity", Infinity, {}, "--1"]) assert.equal(numberEditValue(value), undefined);
  for (const value of ["", "-", ".", "-.", null]) assert.equal(numberEditValue(value), null);
  assert.equal(numberEditValue("-.25"), -0.25);
  assert.equal(editRuleMessage("number", 11, {min: 0, max: 10}), "valueOutOfRange");
  const pattern = /^[A-Z]{2}[0-9]{4}$/g; pattern.lastIndex = 3;
  assert.equal(editRuleMessage("text", "AB1234", {pattern}), null);
  assert.equal(pattern.lastIndex, 3);
  assert.equal(editRuleMessage("text", "A", {pattern}), "invalidFormat");
  assert.equal(editRuleMessage("text", "", {pattern}), null);
  assert.equal(equalEditValues(null, ""), true);
});
test("editor config options are separated and frozen; registry rejects reserved names", () => {
  const factory = () => null;
  const config = resolveEditType({type: "custom", editor: factory, maxLength: 6});
  assert.equal(config?.editor, factory);
  assert.deepEqual(config?.options, {maxLength: 6});
  assert.equal(Object.isFrozen(config?.options), true);
  assert.equal(resolveEditType({type: "custom"}), null);
  for (const name of ["", " ", "custom", "checkbox"]) assert.throws(() => HGridX.registerEditor(name, factory), TypeError);
  assert.throws(() => HGridX.registerEditor("bad", null as never), TypeError);
  HGridX.registerEditor("text", factory);
  assert.equal(registeredEditor("text"), factory);
  assert.equal(HGridX.unregisterEditor("text"), true);
  assert.equal(HGridX.unregisterEditor("text"), false);
});
