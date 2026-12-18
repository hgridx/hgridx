<script setup>
import {onBeforeUnmount, onMounted, ref} from "vue";
import "@hgridx/core/style.css";

/** @typedef {{mount(host: HTMLElement): void; destroy(): void}} Mountable */

const props = defineProps({
  createGrid: {
    type: /** @type {import("vue").PropType<() => Mountable>} */ (Function),
    required: true
  }
});
const host = ref(/** @type {HTMLDivElement | null} */ (null));

/** @type {Mountable | null} */
let grid = null;

onMounted(() => {
  if (!host.value) return;
  const nextGrid = props.createGrid();
  try {
    nextGrid.mount(host.value);
  } catch (error) {
    nextGrid.destroy();
    throw error;
  }
  grid = nextGrid;
});

onBeforeUnmount(() => {
  // Grid and Widget instances both release their DOM and listeners through destroy().
  grid?.destroy();
  grid = null;
});
</script>

<template>
  <div ref="host" style="width: 100%; height: 100%"></div>
</template>
