import { bindings, defineConfig, defineWorker } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: defineWorker({
    name: "madsi-tool-runner",
    entrypoint,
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
