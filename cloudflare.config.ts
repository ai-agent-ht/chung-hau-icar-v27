import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "chung-hau-icar-v27",
    compatibilityDate: "2026-12-07",
    assets: {
      directory: "./",
      notFoundHandling: "single-page-application",
    },
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
  },
});
