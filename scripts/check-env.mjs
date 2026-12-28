// Lists keys named in .env.example that have no value anywhere. Prints names only, never values.
// A key is optional when its line, or the line above it, contains "# optional".
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

if (!existsSync(".env.example")) process.exit(0);
const values = {};
for (const file of [".env.development", ".env", ".env.local", ".env.development.local"]) {
  if (existsSync(file)) Object.assign(values, parseEnv(readFileSync(file, "utf8")));
}

const lines = readFileSync(".env.example", "utf8").split(/\r?\n/);
const missing = [];
lines.forEach((line, i) => {
  const key = line.match(/^\s*(?:export\s+)?([A-Za-z_]\w*)\s*=/)?.[1];
  if (!key) return;
  const optional = /#\s*optional/i.test(line) || /^\s*#\s*optional/i.test(lines[i - 1] ?? "");
  if (!optional && !(process.env[key] || values[key])) missing.push(key);
});
if (missing.length) {
  console.error(`Missing keys, add them to .env.local: ${missing.join(", ")}`);
  process.exit(1);
}
