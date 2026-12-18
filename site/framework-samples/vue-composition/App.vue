<script setup>
import {onUnmounted, ref} from "vue";
import {HGridXStore, HGridX} from "@hgridx/core";
import HGridXComponent from "./HGridXComponent.vue";

const columns = [{bind: "name", text: "Name"}, {bind: "score", text: "Score"}];
const visible = ref(true);
const store = new HGridXStore();

onUnmounted(() => store.dispose());

function createGrid() {
  const grid = new HGridX(columns, store, {language: "en"});
  grid.on("cellClick", ({value}) => console.log(value));
  return grid;
}

function loadRows() {
  store.loadData([{name: "Ada", score: 90}, {name: "Grace", score: 85}]);
}
</script>

<template>
  <main>
    <button type="button" @click="loadRows">Load</button>
    <button type="button" @click="visible = !visible">
      {{ visible ? "Remove grid" : "Show grid" }}
    </button>
    <div style="height: 240px">
      <HGridXComponent v-if="visible" :create-grid="createGrid" />
    </div>
  </main>
</template>
