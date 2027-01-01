import fs from "node:fs";
import { RESULTS_DIR } from "./sweep-paths";

/** Fresh results for each run (screenshots are overwritten in place). */
export default function globalSetup() {
  fs.rmSync(RESULTS_DIR, { recursive: true, force: true });
  fs.mkdirSync(RESULTS_DIR, { recursive: true });
}
