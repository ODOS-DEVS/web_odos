import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  // The same `@/` the app uses (tsconfig.json), so a test can load a file that imports with it.
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)).replace(/\/$/, "") } },
  test: { exclude: [...configDefaults.exclude, "e2e/**"] },
});
