<script setup>
import {ref} from "vue";
import {HGridXPagingWidget} from "@hgridx/core";
import HGridXComponent from "./HGridXComponent.vue";

/** @typedef {{name: string; score: number}} Row */
const columns = [{bind: "name", text: "Name"}, {bind: "score", text: "Score"}];
const visible = ref(true);

// The Widget owns its Store. Keep the rows and instance outside Vue's reactive proxies.
/** @type {Row[]} */
let rows = [];
/** @type {HGridXPagingWidget<Row> | null} */
let paging = null;

function createGrid() {
  const widget = new HGridXPagingWidget(columns, rows, {
    pageSize: 2,
    pageSizeOptions: [2, 5, 10],
    gridOptions: {language: "en"}
  });
  widget.grid.on("cellClick", ({value}) => console.log("cell", value));
  widget.on("pageChange", ({page, total}) => console.log("page", page, "of", total, "rows"));
  paging = widget;
  return widget; // HGridXComponent calls destroy() when it unmounts.
}

function loadRows() {
  rows = [
    {name: "Ada", score: 90}, {name: "Grace", score: 85}, {name: "Alan", score: 78},
    {name: "Linus", score: 88}, {name: "Margaret", score: 95}
  ];
  paging?.setData(rows); // A destroyed instance ignores setData().
}
</script>

<template>
  <main>
    <button type="button" @click="loadRows">Load</button>
    <button type="button" @click="visible = !visible">
      {{ visible ? "Remove grid" : "Show grid" }}
    </button>
    <div style="height: 320px">
      <HGridXComponent v-if="visible" :create-grid="createGrid" />
    </div>
  </main>
</template>
