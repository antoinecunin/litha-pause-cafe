import { createApp } from "vue";
import { afficherCode } from "./afficher-code";
import Exemple from "./Exemple.vue";
import source from "./Exemple.vue?raw";

createApp(Exemple).mount("#app");
afficherCode(source);
