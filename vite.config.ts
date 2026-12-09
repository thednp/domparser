import { defineConfig } from "vite-plus";

export default defineConfig({
  staged: {
    "*": "vp check --fix",
  },
  fmt: {
    ignorePatterns: [
      "dist/**",
      "coverage/**",
      "experiments/**",
      "bench/fixtures/v0.1-latest/**",
      "bench/fixtures/v0.2.1/**",
      "bench/fixtures/**/*.html",
      "**/node_modules/**",
    ],
  },
  lint: {
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    options: { typeAware: true, typeCheck: true },
    ignorePatterns: ["test/**", "demo/**", "experiments/**", "bench/**", "dist/**"],
  },
  test: {
    globals: true,
    coverage: {
      provider: "istanbul",
      reporter: ["html", "text", "lcov"],
      enabled: true,
      include: ["src"],
    },
  },
  pack: {
    entry: {
      index: "src/index.ts",
      parser: "src/parts/parser.ts",
      "dom-parser": "src/parts/dom-parser.ts",
      dom: "src/parts/prototype.ts",
    },
    target: "esnext",
    platform: "neutral",
    exports: true,
    dts: {
      sideEffects: false,
      sourcemap: false,
    },
    clean: true,
    format: ["esm", "cjs"],
    sourcemap: true,
    globalName: "DomParser",
  },
});
