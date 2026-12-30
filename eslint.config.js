// ESLint prüft die Browser-Skripte in public/. Sie sind reines JavaScript und werden
// sonst von nichts geprüft. src/ und test/ prüft der TypeScript-Compiler (strict) in
// `npm test` über `npm run build`; typescript-eslint unterstützt TypeScript 7 noch nicht.
import js from "@eslint/js";
import globals from "globals";

// Was public/kompetenzen.js für schueler.js und lehrperson.js bereitstellt.
const gemeinsam = Object.fromEntries(
  ["GRUND", "LBL", "STUFE", "STUFE_HILFE", "anzeigeId", "statusFuer", "PILL", "semOf", "semLabel", "esc", "toast", "copy", "ladeKompetenzen", "formeListe"].map((n) => [n, "readonly"]),
);

export default [
  { ignores: ["dist/", "node_modules/"] },
  js.configs.recommended,
  {
    files: ["public/**/*.js"],
    languageOptions: { sourceType: "script", globals: { ...globals.browser } },
    rules: {
      // Leere catch-Blöcke sind gewollt (z. B. localStorage im privaten Modus).
      "no-empty": ["error", { allowEmptyCatch: true }],
      "no-unused-vars": ["error", { caughtErrors: "none" }],
    },
  },
  {
    files: ["public/kompetenzen.js"],
    rules: { "no-unused-vars": ["error", { vars: "local", caughtErrors: "none" }] },
  },
  {
    files: ["public/schueler.js", "public/lehrperson.js"],
    languageOptions: { globals: gemeinsam },
  },
];
