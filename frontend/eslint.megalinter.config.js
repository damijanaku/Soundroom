import baseConfig from "./eslint.config.js";

export default [
  ...baseConfig,
  {
    rules: {
      // Catch potential bugs and maintainability issues in changed code.
      complexity: ["error", 15],
      "max-depth": ["error", 4],
      "no-empty": ["error", { allowEmptyCatch: false }],
      "no-unreachable": "error",
      "no-useless-catch": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
];
