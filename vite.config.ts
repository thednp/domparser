import { resolve } from "node:path";
import { defineConfig } from "vite-plus";
import pkg from "./package.json" with { type: "JSON" };

const NAME = "DomParser";

const year = new Date().getFullYear();
const miniBanner = `/*! DomParser $package v${pkg.version} | ${pkg.author} © ${year} | ${pkg.license}-License */`;

export default defineConfig({
  staged: {
    "*": "vp check --fix",
  },
  fmt: {
    ignorePatterns: ["dist/**", "coverage/**", "experiments/**", "docs/**"],
  },
  lint: {
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    ignorePatterns: ["dist/**", "bench/**", "coverage/**", "experiments/**", "docs/**", "test/**"],
    options: { typeAware: true, typeCheck: true },
  },
  test: {
    // Vitest v4 compatibility: preserve mock call history.
    // https://viteplus.dev/guide/vitest-v5#remove-unneeded-compatibility-settings
    clearMocks: false,
    globals: true,
    environment: "node",
    coverage: {
      provider: "istanbul",
      reporter: ["html", "text", "lcov"],
      enabled: true,
      include: ["src/**/*"],
    },
  },
  base: "./",
  resolve: {
    alias: {
      "~": resolve(__dirname, "src"),
    },
  },
  pack: [
    {
      // IIFE (banner only on this format)
      format: "iife",
      banner: miniBanner.replace("$package", "IIFE"),
      entry: resolve(__dirname, "src/index.ts"),
      outputOptions: {
        codeSplitting: false,
        entryFileNames: "index.js",
        comments: false,
        globals: {
          [pkg.name]: NAME,
        },
      },
      platform: "browser",
      target: "esnext",
      sourcemap: true,
      minify: true,
      globalName: NAME,
    },
    // ESM Modules
    {
      format: "esm",
      platform: "neutral",
      exports: true,
      entry: {
        index: resolve(__dirname, "src/index.ts"),
        "dom-parser": resolve(__dirname, "src/parts/dom-parser.ts"),
        parser: resolve(__dirname, "src/parts/parser.ts"),
        dom: resolve(__dirname, "src/parts/prototype.ts"),
        load: resolve(__dirname, "src/parts/load.ts"),
      },
      deps: {
        neverBundle: ["@thednp/domparser/dom-parser"],
      },
      target: "esnext",
      sourcemap: true,
      dts: {
        sourcemap: true,
        sideEffects: false,
      },
      outExtensions: () => ({ js: ".mjs", dts: ".d.mts" }),
      outputOptions: {
        codeSplitting: true,
        comments: { legal: true, annotation: true, jsdoc: true },
        globals: {
          [pkg.name]: NAME,
        },
      },
    },
    // /load subpath (fetch and extraction layer)
    // {
    //   format: "esm",
    //   platform: "neutral",
    //   entry: resolve(__dirname, "src/parts/load.ts"),
    //   target: "esnext",
    //   sourcemap: true,
    //   deps: {
    //     neverBundle: ["@thednp/domparser/dom-parser"],
    //   },
    //   dts: {
    //     sourcemap: true,
    //     sideEffects: false,
    //   },
    //   outExtensions: () => ({ js: ".mjs", dts: ".d.mts" }),
    //   outputOptions: {
    //     codeSplitting: false,
    //     comments: { legal: true, annotation: true, jsdoc: true },
    //     globals: {
    //       [pkg.name]: NAME,
    //     },
    //   },
    // },
    // No CJS build: packages are ESM-only (plus the IIFE browser bundle).
  ],
});
