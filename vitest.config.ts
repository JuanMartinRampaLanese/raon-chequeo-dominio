import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["**/*.test.ts"],
    mockReset: true,
    restoreMocks: true,
    coverage: { reporter: ["text", "json", "html"] },
  },
});
