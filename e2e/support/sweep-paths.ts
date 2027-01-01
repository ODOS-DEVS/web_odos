import path from "node:path";

/** Sweep output (screenshots + report). Override with SWEEP_OUT. */
export const SWEEP_OUT = process.env.SWEEP_OUT ?? path.resolve(__dirname, "../.sweep");
export const RESULTS_DIR = path.join(SWEEP_OUT, "results");
