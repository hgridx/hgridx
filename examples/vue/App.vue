<script setup lang="ts">
import {onBeforeUnmount, onMounted, ref} from "vue";
import {mountGrid} from "./grid";

const host = ref<HTMLElement>();
let cleanup: (() => void) | undefined;
onMounted(() => {
  cleanup = mountGrid(host.value!);
});
onBeforeUnmount(() => cleanup?.());
</script>

<template>
  <div id="grid" ref="host"></div>
</template>
