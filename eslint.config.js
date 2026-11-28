import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["node_modules/", "docs/app.js", "docs/charts.js", "test-results/", "playwright-report/"] },
  js.configs.recommended,
  {
    files: ["docs/js/**/*.js"],
    languageOptions: { globals: { ...globals.browser } }
  },
  {
    files: ["tests/**/*.js", "*.config.js"],
    languageOptions: { globals: { ...globals.node } }
  },
  {
    rules: {
      complexity: ["error", 10],
      "max-depth": ["error", 4],
      "no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      eqeqeq: ["error", "always"],
      "prefer-const": "error"
    }
  }
];
