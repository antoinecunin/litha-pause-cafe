import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts", "src/react.tsx"],
  format: "esm",
  fixedExtension: false,
  hash: false,
  dts: true,
  minify: true,
  sourcemap: true,
  deps: { neverBundle: ["react", "react/jsx-runtime"] },
});
