import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Berkas sisa proyek lama di akar folder, bukan bagian EGZY Care.
    "**/*.js",
    "**/*.php",
    "storage/**",
  ]),
]);

export default eslintConfig;
