import assert from "node:assert/strict";
import {withContractPage} from "./fixtures/presentation-page.mjs";

await withContractPage(async ({page, cell, settle, run, menu, filter}) => {
  await run("combo reads late options from the original array and keeps an open editor stable", async () => {
    await page.evaluate(() => {
      window.channelOptions = [];
      make([{bind: "channel", displayType: "combo", editType: "combo", comboOptions: channelOptions}], [],
        {language: "EN"});
      channelOptions.push({code: "online", label: "Online"}, {code: "retail", label: "Retail"},
        {code: "retail", label: "Duplicate"});
      f.store.loadData([{channel: "online"}, {channel: "retail"}]);
    });
    await settle();
    assert.equal(await cell(0, 0).textContent(), "Online");
    assert.equal(await cell(1, 0).textContent(), "Retail");
    await filter();
    const popup = page.locator(".hgx__filter-popup");
    assert.equal(await popup.getByRole("checkbox", {name: "Retail", exact: true}).count(), 1);
    await popup.locator(".hgx__filter-popup-close").click();
    await cell(0, 0).dblclick();
    const editor = page.locator(".hgx__editor select");
    assert.deepEqual(await editor.locator("option").allTextContents(), ["Online", "Retail"]);
    await editor.selectOption({label: "Retail"});
    await page.evaluate(() => channelOptions.reverse());
    await editor.press("Enter");
    assert.equal(await page.evaluate(() => f.store.getValue(0, "channel")), "retail");
    assert.equal(await cell(0, 0).textContent(), "Duplicate");
  });

  await run("combo filter labels, typed codes, label updates, sorting and clipboard", async () => {
    await page.evaluate(() => {
      make([{bind: "status", text: "Status", displayType: "combo", comboOptions: [
        {code: 2, label: "Alpha"}, {code: 1, label: "Shared"}, {code: "1", label: "Shared"},
        {code: "", label: "Unassigned"}
      ]}], [{status: 2}, {status: 1}, {status: "1"}, {status: ""}, {status: null}, {status: "unknown"}], {language: "EN"});
      window.copies = [];
      Object.defineProperty(navigator, "clipboard", {configurable: true, value: {writeText: async text => copies.push(text)}});
    });
    assert.deepEqual(await page.locator(".hgx__data-row .hgx__cell").allTextContents(),
      ["Alpha", "Shared", "Shared", "Unassigned", "", "unknown"]);
    await cell(0, 0).click();
    await page.keyboard.press("Control+c");
    await page.waitForFunction(() => copies.length === 1);
    await page.keyboard.press("Control+a");
    await page.keyboard.press("Control+c");
    await page.waitForFunction(() => copies.length === 2);
    assert.deepEqual(await page.evaluate(() => copies), ["Alpha", "Alpha\nShared\nShared\nUnassigned\n\nunknown"]);
    await menu();
    await page.locator('[data-action="sort-asc"]').click();
    await settle();
    assert.deepEqual(await page.evaluate(() => f.store.getData().filter(row => typeof row.status === "number").map(row => row.status)), [1, 2]);
    await filter();
    const popup = page.locator(".hgx__filter-popup");
    await popup.getByRole("button", {name: "Clear all"}).click();
    await popup.locator('input[type="search"]').fill("shared");
    assert.equal(await popup.getByRole("checkbox").count(), 2);
    await popup.getByRole("checkbox", {name: 'Shared ("1")', exact: true}).check();
    await popup.locator(".hgx__filter-popup-apply").click();
    await settle();
    assert.deepEqual(await page.evaluate(() => f.store.getData().map(row => row.status)), ["1"]);
    assert.equal(await page.evaluate(() => f.grid.startEdit(0, 0)), false);
    await filter();
    await page.evaluate(() => f.grid.updateColumnDefinition(0, {comboOptions: [
      {code: 1, label: "Number"}, {code: "1", label: "Text"}
    ]}));
    assert.equal(await popup.isVisible(), false);
    assert.equal(await cell(0, 0).textContent(), "Text");
    await filter();
    assert.equal(await popup.getByRole("checkbox", {name: "Text", exact: true}).isChecked(), true);
    assert.equal(await popup.getByRole("checkbox", {name: "Number", exact: true}).isChecked(), false);
  });

  await run("native combo editor keeps code types, unknown values and existing edit lifecycle", async () => {
    await page.evaluate(() => {
      make([{bind: "status", editType: "combo", comboOptions: [
        {code: 1, label: "Shared"}, {code: "1", label: "Shared"}, {code: "", label: "Unassigned"}
      ]}], [{status: "unknown"}, {status: null}]);
      f.store.on("beforeValueChange", (_, {newValue}) => newValue !== "1");
    });
    const editor = page.locator(".hgx__editor select");
    await cell(0, 0).dblclick();
    assert.equal(await editor.inputValue(), "unknown");
    await editor.press("Enter");
    assert.equal(await cell(0, 0).textContent(), "unknown");
    await cell(0, 0).dblclick();
    await editor.selectOption({label: 'Shared ("1")'});
    await editor.press("Enter");
    assert.equal(await editor.isVisible(), true);
    await editor.selectOption({label: "Shared (1)"});
    await editor.press("Enter");
    assert.equal(await page.evaluate(() => f.store.getValue(0, "status")), 1);
    assert.equal(await cell(0, 0).textContent(), "1");
    await cell(1, 0).dblclick();
    await editor.selectOption({label: "Unassigned"});
    await editor.press("Enter");
    assert.equal(await page.evaluate(() => f.store.getValue(1, "status")), "");
    await cell(1, 0).dblclick();
    await editor.selectOption({label: "Shared (1)"});
    await editor.press("Escape");
    assert.equal(await page.evaluate(() => f.store.getValue(1, "status")), "");
    await cell(1, 0).dblclick();
    await editor.selectOption({label: "Shared (1)"});
    await page.evaluate(() => f.grid.updateColumnDefinition(0, {comboOptions: [{code: 1, label: "Updated"}]}));
    assert.equal(await editor.count(), 0);
    assert.equal(await page.evaluate(() => f.store.getValue(1, "status")), "");
  });
});
