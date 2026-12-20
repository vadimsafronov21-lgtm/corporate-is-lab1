import { build, mergeConfig } from "vite";
import config from "../vite.config.js";
// Same source and minifier; only eager vs lazy chunk generation differs.
await build(
  mergeConfig(config, {
    build: {
      outDir: ".measure/eager",
      rolldownOptions: { output: { codeSplitting: false } },
    },
  }),
);
await build(config);
