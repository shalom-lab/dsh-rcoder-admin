export default [
  {
    ignores: [
      "node_modules/**",
      "dist/**",
      "test-results/**",
      "playwright-report/**",
    ],
  },
  {
    files: ["**/*.js", "**/*.jsx"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: Object.fromEntries(
        [
          "window",
          "document",
          "navigator",
          "localStorage",
          "sessionStorage",
          "URL",
          "URLSearchParams",
          "Blob",
          "Response",
          "fetch",
          "AbortController",
          "AbortSignal",
          "setTimeout",
          "process",
          "console",
        ].map((key) => [key, "readonly"]),
      ),
    },
    rules: {
      "no-undef": "error",
      "no-unreachable": "error",
      "no-dupe-keys": "error",
      "no-unused-vars": [
        "error",
        { varsIgnorePattern: "^[A-Z]", args: "none", caughtErrors: "none" },
      ],
    },
  },
];
