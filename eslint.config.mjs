import parser from "@typescript-eslint/parser";
import plugin from "@typescript-eslint/eslint-plugin";

export default [
  {
    files: ["tools/**/*.mts"],
    languageOptions: { parser },
    plugins: { "@typescript-eslint": plugin },
    rules: plugin.configs.recommended.rules,
  },
];
