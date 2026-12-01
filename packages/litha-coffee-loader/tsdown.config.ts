import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts", "src/react.tsx"],
  format: "esm",
  fixedExtension: false,
  hash: false,
  dts: true,
  minify: true,
  sourcemap: true,
  external: ["react", "react/jsx-runtime"],
});
