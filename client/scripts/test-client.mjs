import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * Client smoke test: type-checks the whole project with the local TypeScript
 * compiler. Fails (non-zero exit) if any type error is present, so `npm test`
 * gives a real build check instead of a placeholder.
 */
const result = spawnSync(resolve(root, "node_modules", ".bin", "tsc"), ["-b"], {
  cwd: root,
  stdio: "inherit",
  shell: process.platform === "win32",
});

if (result.error) {
  console.error("Failed to run tsc:", result.error.message);
  process.exit(1);
}

if (result.status !== 0) {
  console.error(`Client type-check failed (exit ${result.status}).`);
  process.exit(result.status ?? 1);
}

console.log("Client type-check passed.");