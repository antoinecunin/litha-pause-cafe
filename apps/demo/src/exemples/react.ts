import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { afficherCode } from "./afficher-code";
import { Exemple } from "./Exemple.react";
import source from "./Exemple.react.tsx?raw";

createRoot(document.getElementById("app") as HTMLElement).render(createElement(Exemple));
afficherCode(source);
