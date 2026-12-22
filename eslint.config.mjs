import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

const reactImports = { regex: "^(react|react-dom)(/|$)", message: "React appartiene agli adattatori e alla presentazione." };
const dragUiImports = { regex: "^@dnd-kit(/|$)", message: "Il trascinamento appartiene alla presentazione." };
const browserGlobals = ["window", "document", "navigator", "localStorage", "sessionStorage", "fetch", "crypto"];
const outerImports = {
  regex: "(^|/)(admin|presentation|composition|config|infrastructure)(/|$)",
  message: "Questo livello riceve le dipendenze esterne attraverso contratti e composizione.",
};
const applicationImports = {
  regex: "(^|/)application(/|$)",
  message: "Il dominio e il codice condiviso non dipendono dal livello Application.",
};
const sharedUiImports = {
  regex: "(^|/)shared/ui(/|$)",
  message: "Il dominio non dipende dai componenti UI condivisi.",
};

export default defineConfig([
  globalIgnores(["dist/", "outputs/", ".wrangler/"]),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ["src/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat.recommended],
  },
  {
    files: ["src/domain/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [reactImports, dragUiImports, outerImports, applicationImports, sharedUiImports] }],
      "no-restricted-globals": ["error", ...browserGlobals],
      "no-restricted-syntax": ["error", { selector: "JSXElement, JSXFragment", message: "Il dominio è indipendente dalla UI." }],
    },
  },
  {
    files: ["src/application/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [outerImports, dragUiImports] }],
    },
  },
  {
    files: ["src/application/**/{state,contracts,selection,sharing,service,edit}.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [outerImports, reactImports, dragUiImports] }],
      "no-restricted-globals": ["error", ...browserGlobals],
    },
  },
  {
    files: ["src/shared/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [outerImports, applicationImports] }],
    },
  },
]);
