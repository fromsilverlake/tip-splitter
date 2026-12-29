// Lists keys named in .env.example that have no value anywhere. Prints names only, never values.
// A key is optional when "# optional" ends its own line or any comment line directly above it.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
// Windows editors may save UTF-16 or add a byte order mark.
const read = (name) => {
  const bytes = readFileSync(join(root, name));
  const text = bytes[0] === 0xff && bytes[1] === 0xfe ? bytes.toString("utf16le") : bytes.toString("utf8");
  return text.replace(/^\uFEFF/, "");
};
if (!existsSync(join(root, ".env.example"))) process.exit(0);

const values = {};
for (const file of [".env.development", ".env", ".env.local", ".env.development.local"]) {
  if (existsSync(join(root, file))) Object.assign(values, parseEnv(read(file)));
}

const missing = [];
let optional = false;
for (const line of read(".env.example").split(/\r?\n/)) {
  const marked = /#\s*optional\s*$/i.test(line);
  const key = line.match(/^\s*(?:export\s+)?([A-Za-z_]\w*)\s*=/)?.[1];
  if (key) {
    if (!optional && !marked && !(process.env[key] || values[key])) missing.push(key);
    optional = false;
  } else optional = /^\s*#/.test(line) && (optional || marked);
}
if (missing.length) {
  console.error(`Missing keys, add them to .env.local: ${missing.join(", ")}`);
  process.exit(1);
}
