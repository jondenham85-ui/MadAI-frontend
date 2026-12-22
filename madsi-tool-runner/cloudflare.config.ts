import { bindings, defineConfig, defineWorker } from "cf/config";
export default defineConfig({
  worker: defineWorker({
    name: "madsi-tool-runner",
    entrypoint: "./src/index.ts",
    compatibilityDate: "2026-12-17",
    observability: {
      enabled: true,
      headSamplingRate: 1,
      logs: { enabled: true, headSamplingRate: 1 },
      traces: { enabled: true, headSamplingRate: 0.1 },
    },
    env: {
      LOADER: bindings.workerLoader(),
    },
  }),
});
