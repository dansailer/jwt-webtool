import js from "@eslint/js";
import globals from "globals";

const unusedVars = [
  "error",
  {
    args: "after-used",
    argsIgnorePattern: "^_",
    varsIgnorePattern: "^_",
    caughtErrors: "all",
    caughtErrorsIgnorePattern: "^_",
  },
];

export default [
  {
    ignores: ["dist/**", "node_modules/**", "pnpm-lock.yaml"],
  },
  js.configs.recommended,
  {
    rules: {
      "no-unused-vars": unusedVars,
      // Key cleanup matches the ASCII control range on purpose.
      "no-control-regex": "off",
      // Locals are initialized, then assigned on every path before they are read.
      "no-useless-assignment": "off",
    },
  },
  {
    files: ["src/**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: {
        ...globals.browser,
        BUILD_VERSION: "readonly",
        // Decoder uses the Node Buffer API that the bundle already provides.
        Buffer: "readonly",
      },
    },
  },
  {
    files: ["tests/**/*.js", "scripts/**/*.mjs", "vitest.config.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
  },
  {
    files: ["webpack.config.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "commonjs",
      globals: {
        ...globals.node,
      },
    },
  },
];
