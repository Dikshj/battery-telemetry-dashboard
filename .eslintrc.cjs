module.exports = {
  root: true,
  env: { browser: true, es2022: true, node: true },
  extends: [
    "eslint:recommended",
    "plugin:@typescript-eslint/recommended",
    "plugin:react-hooks/recommended",
  ],
  parser: "@typescript-eslint/parser",
  parserOptions: { ecmaVersion: "latest", sourceType: "module" },
  plugins: ["react-refresh"],
  ignorePatterns: ["dist", "storybook-static", "node_modules", "scripts", "*.cjs"],
  rules: {
    "@typescript-eslint/no-explicit-any": "error",
    "@typescript-eslint/no-non-null-assertion": "error",
    "@typescript-eslint/consistent-type-imports": "warn",
    "@typescript-eslint/no-unused-vars": [
      "error",
      { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
    ],
  },
  overrides: [
    {
      // The domain layer is the core of the review. Lock it down hard.
      files: ["src/domain/**/*.ts"],
      excludedFiles: ["src/domain/**/*.test.ts"],
      rules: {
        "no-restricted-imports": [
          "error",
          { patterns: ["react", "react-*", "*.css"] },
        ],
      },
    },
  ],
};
