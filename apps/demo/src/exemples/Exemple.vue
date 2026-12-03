<script setup lang="ts">
import "litha-pause-cafe";
import { ref } from "vue";
import { importer } from "./importer";

const ouvert = ref(false);
const progression = ref(0);

async function lancer() {
  progression.value = 0;
  ouvert.value = true;
  await importer((pourcent) => {
    progression.value = pourcent;
  });
}
</script>

<template>
  <button type="button" @click="lancer">Importer les fichiers</button>
  <litha-coffee-loader
    :open="ouvert"
    :progress="progression"
    drink="latte-macchiato"
    @litha-close="ouvert = false"
  />
</template>
