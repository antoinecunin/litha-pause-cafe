import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const lib = (p: string) =>
  fileURLToPath(new URL(`../../packages/litha-coffee-loader/src/${p}`, import.meta.url));

/**
 * Un custom element ne peut être défini qu'une fois par page : après une modification du paquet,
 * la mise à jour à chaud garderait l'ancienne classe. On recharge donc la page entière.
 */
const reloadOnPackageChange = (): Plugin => ({
  name: "reload-on-package-change",
  handleHotUpdate({ file, server }) {
    if (!file.includes("/packages/litha-coffee-loader/src/")) return;
    server.ws.send({ type: "full-reload" });
    return [];
  },
});

export default defineConfig({
  plugins: [react(), reloadOnPackageChange()],
  // En dev, on pointe directement sur les sources du paquet : rechargement instantané.
  resolve: {
    alias: [
      { find: /^litha-coffee-loader\/react$/, replacement: lib("react.tsx") },
      { find: /^litha-coffee-loader$/, replacement: lib("index.ts") },
    ],
  },
  server: { port: 5173 },
  preview: { port: 4173 },
});
