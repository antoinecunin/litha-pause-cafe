import { Component, CUSTOM_ELEMENTS_SCHEMA, signal } from "@angular/core";
import "litha-pause-cafe";
import { importer } from "./importer";

@Component({
  selector: "app-exemple",
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <button type="button" (click)="lancer()">Importer les fichiers</button>
    <litha-coffee-loader
      [open]="ouvert()"
      [progress]="progression()"
      drink="latte-macchiato"
      (litha-close)="ouvert.set(false)"
    />
  `,
})
export class Exemple {
  readonly ouvert = signal(false);
  readonly progression = signal(0);

  async lancer() {
    this.progression.set(0);
    this.ouvert.set(true);
    await importer((pourcent) => this.progression.set(pourcent));
  }
}
