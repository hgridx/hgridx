import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
import test from "node:test";
import ts from "typescript";
import {HGRIDX_THEME_COLOR_VARIABLES} from "../../src/HGridXTheme.js";
import {messageTranslations} from "../../src/messages.js";
import {apiEntryNames, apiSections} from "../../site/api-reference-content.js";

const entryPath = fileURLToPath(new URL("../../src/index.ts", import.meta.url));
const program = ts.createProgram([entryPath], {
  module: ts.ModuleKind.NodeNext,
  target: ts.ScriptTarget.ES2022,
  strict: true,
  skipLibCheck: true,
  types: []
});
const checker = program.getTypeChecker();
const entry = checker.getSymbolAtLocation(program.getSourceFile(entryPath)!);
assert.ok(entry);
const exports = new Map(checker.getExportsOfModule(entry).map(symbol => [
  symbol.name, symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
]));

// Internal declarations currently emitted by the library but not part of the supported API.
const internalExports = ["HGridXStoreChangeEvent"];
const internalMembers: Record<string, readonly string[]> = {
  HGridX: ["reportWidgetError"],
  HGridXStore: ["createDisplayReader", "subscribe", "hasFilterPredicate"]
};

const hasInternalTag = (symbol: ts.Symbol) =>
  symbol.declarations?.some(node => ts.getJSDocTags(node).some(tag => tag.tagName.text === "internal")) ?? false;
const declaredFields = (name: string) => checker.getPropertiesOfType(checker.getDeclaredTypeOfSymbol(exports.get(name)!));
const fieldNames = (name: string) => declaredFields(name).map(symbol => symbol.name);
const ownFields = (name: string, inherited: string) => fieldNames(name).filter(key => !fieldNames(inherited).includes(key));
const publicMembers = (name: string) => {
  const symbol = exports.get(name)!;
  const visible = (member: ts.Symbol) => !hasInternalTag(member) && !internalMembers[name]?.includes(member.name) &&
    !member.declarations?.some(declaration => ts.getCombinedModifierFlags(declaration) &
      (ts.ModifierFlags.Protected | ts.ModifierFlags.Private));

  const instance = declaredFields(name).filter(visible).map(member => {
    if (!member.name.startsWith("__@")) return member.name;
    const declaration = member.valueDeclaration;
    return declaration && ts.isMethodDeclaration(declaration) ? declaration.name.getText() : member.name;
  });
  const statics = checker.getPropertiesOfType(checker.getTypeOfSymbol(symbol))
    .filter(member => visible(member) && member.name !== "prototype").map(member => name + "." + member.name);
  return [...instance, ...statics];
};

const normalizedName = (name: string) => name.replace(/^new /, "").replace(/<.*>$/, "");

function missingEntries(sections: typeof apiSections): string[] {
  const scoped = new Map(sections.map(section => [section.id,
    new Set(section.entries.flatMap(([name]) => apiEntryNames(name).map(normalizedName)))]));
  const all = new Set([...scoped.values()].flatMap(names => [...names]));
  const missing: string[] = [];
  const expect = (scope: string, names: readonly string[], sections: readonly string[]) => {
    for (const name of names) {
      if (!sections.some(id => scoped.get(id)?.has(name))) missing.push(`${scope}: ${name}`);
    }
  };
  for (const name of exports.keys()) {
    if (!internalExports.includes(name) && !hasInternalTag(exports.get(name)!) && !all.has(name)) missing.push(`export: ${name}`);
  }
  for (const [name, groups] of [
    ["HGridX", ["api-grid"]],
    ["HGridXStore", ["api-store"]],
    ["HGridXWidget", ["api-widgets"]],
    ["HGridXPagingWidget", ["api-widgets", "api-paging-widget"]],
    ["HGridXInfiniteWidget", ["api-widgets", "api-infinite-widget"]]
  ] as const) expect(name, publicMembers(name), groups);

  for (const [name, section] of [
    ["HGridXOptions", "api-options"], ["HGridXColumn", "api-columns"], ["HGridXCsvOptions", "api-csv"],
    ["HGridXThemeOptions", "api-theme"], ["HGridXWidgetOptions", "api-widget-options"],
    ["HGridXEventMap", "api-events"], ["HGridXStoreEventMap", "api-store-events"],
    ["HGridXPagingWidgetEventMap", "api-paging-widget"], ["HGridXInfiniteWidgetEventMap", "api-infinite-widget"]
  ]) expect(name, fieldNames(name), [section]);

  for (const [name, inherited, section] of [
    ["HGridXPagingWidgetOptions", "HGridXWidgetOptions", "api-paging-widget"],
    ["HGridXRemotePagingWidgetOptions", "HGridXPagingWidgetOptions", "api-paging-widget"],
    ["HGridXInfiniteWidgetOptions", "HGridXWidgetOptions", "api-infinite-widget"]
  ]) expect(name, ownFields(name, inherited), [section]);
  return missing;
}

test("API reference covers public exports, class members, options and event maps in their sections", () => {
  for (const name of internalExports) assert.ok(hasInternalTag(exports.get(name)!), name);
  for (const [className, names] of Object.entries(internalMembers)) {
    for (const name of names) assert.ok(hasInternalTag(declaredFields(className).find(symbol => symbol.name === name)!), name);
  }
  assert.deepEqual(missingEntries(apiSections), []);
  for (const {id, entries} of apiSections) {
    assert.ok(entries.every(([, signature, description, example]) => signature.trim() && example.trim() &&
      description.length === 4 && description.every(text => text.trim())), id);
  }
});

test("coverage reports a removed Widget option, Grid method, and exported types", () => {
  const remove = new Set(["filterButton", "getFilterState / setFilterState", "HGridXInitialOptions", "HGridXStoreRowType"]);
  const incomplete = apiSections.map(section => ({
    ...section, entries: section.entries.filter(([name]) => !remove.has(name))
  }));
  assert.deepEqual(missingEntries(incomplete).sort(), [
    "HGridX: getFilterState", "HGridX: setFilterState", "HGridXWidgetOptions: filterButton", "export: HGridXInitialOptions", "export: HGridXStoreRowType"
  ]);
});

test("message and palette tables stay in sync with their source catalogs", () => {
  const entries = apiSections.flatMap(section => section.entries);
  const messages = entries.find(([name]) => name === "HGridXMessageKey")?.[5]?.rows;
  assert.deepEqual(messages, Object.entries(messageTranslations).map(([key, translations]) => [key, translations[1]]));
  const colors = entries.find(([name]) => name === "HGridXThemeColors")?.[5]?.rows;
  assert.deepEqual(colors?.map(([key, variable]) => [key, variable]),
    Object.entries(HGRIDX_THEME_COLOR_VARIABLES).map(([key, suffix]) => [key, "--hgx-" + suffix]));
});
