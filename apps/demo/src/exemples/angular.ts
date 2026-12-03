import "@angular/compiler"; // compilation des gabarits dans le navigateur : pas besoin d'Angular CLI ici
import { bootstrapApplication } from "@angular/platform-browser";
import { afficherCode } from "./afficher-code";
import { Exemple } from "./exemple.component";
import source from "./exemple.component.ts?raw";

document.getElementById("app")?.append(document.createElement("app-exemple"));
bootstrapApplication(Exemple).catch(console.error);
afficherCode(source);
