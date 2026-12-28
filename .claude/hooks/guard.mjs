// PreToolUse hook for shell commands. Catches costly accidents in every permission mode, bypass included.
// It reads command text, so it is a seat belt, not a security boundary.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join, relative, isAbsolute, resolve } from "node:path";

const input = JSON.parse(readFileSync(0, "utf8"));
const cwd = input.cwd || process.cwd();
const root = resolve(process.env.CLAUDE_PROJECT_DIR || cwd);
const block = (why) => {
  console.error(`Blocked by .claude/hooks/guard.mjs: ${why} Don't work around this. Use a safer way, or ask the user to run it.`);
  process.exit(2);
};

// Heredoc bodies and quoted prose (commit messages) are data, unless they are handed to another shell.
const raw = String(input.tool_input?.command ?? "").replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\s|$)/g, "$3");
const nested = /\b(?:bash|sh|zsh|pwsh|powershell|cmd)(?:\.exe)?\s+(?:-\w+\s+)*(?:-l?c|-command|\/c)\b/i.test(raw);
const text = nested ? raw.replace(/["']/g, " ") : raw.replace(/"(?:\\.|[^"\\])*"|'[^']*'/g, (q) => (/\s/.test(q) ? '""' : q.slice(1, -1)));

const git = String.raw`\bgit(?:\.exe)?(?:\s+-[cC]\s+\S+|\s+--?[\w-]+(?:=\S+)?)*\s+`;
const rules = [
  [git + String.raw`reset\b[^;&|\n]*--hard`, "git reset --hard discards uncommitted work."],
  [git + String.raw`clean\b[^;&|\n]*(?:\s-\w*f|--force)`, "git clean -f deletes untracked files for good."],
  [git + String.raw`(?:checkout|restore)\b[^;&|\n]*\s\.(?:\s|$)`, "this discards all uncommitted changes."],
  [git + String.raw`stash\s+(?:drop|clear)`, "this deletes stashed work."],
  [git + String.raw`push\b[^;&|\n]*(?:\s--force|\s-\w*f\b|\s\+\S)`, "force push can destroy published work."],
  [git + String.raw`push\b[^;&|\n]*(?:\s|:|refs/heads/)main(?=\s|$|[;&|)])`, "main only changes through a pull request."],
  [String.raw`\b(?:curl|wget|iwr|irm|invoke-webrequest|invoke-restmethod)\b[^;\n]*\|\s*(?:sudo\s+)?(?:bash|sh|zsh|iex|invoke-expression|python3?|node)\b`, "this runs code straight from the internet."],
  [String.raw`\b(?:iex|invoke-expression)\b[^;\n]*\b(?:iwr|irm|invoke-webrequest|invoke-restmethod|downloadstring)\b`, "this runs code straight from the internet."],
  [String.raw`\b(?:npm|pnpm|yarn)\s+publish\b|\b(?:vercel|netlify)\b[^;&|\n]*\s--prod|\b(?:wrangler|flyctl|fly|firebase)\s+deploy\b|\b(?:terraform|pulumi|cdk)\s+(?:apply|up|deploy|destroy)\b`, "publishing and production deploys need the user."],
  [String.raw`\bgh\s+repo\s+(?:delete|edit|archive)\b`, "changing or deleting the repository needs the user."],
  [String.raw`\bgh\s+pr\s+merge\b|\bgh\s+api\b[^;&|\n]*/merge\b`, "merging happens only through /approve, typed by the user."],
  [String.raw`\bgh\s+api\b(?=[^;&|\n]*(?:/rulesets|/protection))(?=[^;&|\n]*(?:-X\s*|--method[\s=]+)(?:DELETE|PUT|PATCH))`, "only the user may loosen the protection of main."],
  [String.raw`pr-approval\.json`, "only the user can approve a pull request."],
  [String.raw`\b(?:cat|type|less|more|head|tail|grep|rg|sed|awk|gc|get-content|select-string|source|strings|base64)\b[^;&|\n]*[\s/\\]\.env(?!\.example|\.development(?!\.local))(?:\.[\w.]+)?(?=\s|$|[;&|)])`, "real .env files hold secrets. Use node scripts/check-env.mjs to see which keys are missing."],
];
if (/\bclaude\b[^;\n]*\s["']?\/approve\b/i.test(raw)) block("only the user can approve a pull request.");
for (const [pattern, why] of rules) if (new RegExp(pattern, "i").test(text)) block(why);

if (new RegExp(git + String.raw`push(?:\s+(?:-u|--set-upstream|origin|HEAD))*\s*(?:$|[;&|\n])`, "i").test(text)) {
  const branch = spawnSync("git", ["branch", "--show-current"], { cwd, encoding: "utf8" }).stdout?.trim();
  if (branch === "main") block("you are on main, and main only changes through a pull request.");
}

// Deletions may only touch this project or the temp folder.
const inside = (base, path) => {
  const r = relative(base, path);
  return r === "" || (!r.startsWith("..") && !isAbsolute(r));
};
const expand = (p) => p
  .replace(/^(?:~|\$\{?HOME\}?|\$env:USERPROFILE|%USERPROFILE%)(?=[\\/]|$)/i, homedir())
  .replace(/^(?:\/tmp|\$\{?(?:TMPDIR|TEMP|TMP)\}?|\$env:TE?MP|%TE?MP%)(?=[\\/]|$)/i, tmpdir())
  .replace(/^\/([a-z])(?=\/|$)/i, (m, d) => (process.platform === "win32" ? `${d}:/` : m));
const valueFlags = /^-(?:erroraction|ea|filter|include|exclude|name|maxdepth|mindepth|type)$/i;

let dir = cwd;
for (const segment of (nested ? text : raw).split(/&&|\|\||[;|\n]/)) {
  const words = (segment.match(/(?:"(?:\\.|[^"\\])*"|'[^']*'|[^\s"'])+/g) ?? [])
    .map((w) => w.replace(/^[({]+(?=.)|(?<=.)[)}]+$/g, "").replace(/^(["'])(.*)\1$/, "$2"))
    .filter((w) => w && !/^\d*>/.test(w));
  while (words.length && /^(?:sudo|do|then|else|time|command|[({]|\w+=.*)$/.test(words[0])) words.shift();
  if (nested && /^(?:bash|sh|zsh|pwsh|powershell|cmd)(?:\.exe)?$/i.test(basename(words[0] ?? ""))) {
    words.splice(0, words.findIndex((w) => /^(?:-l?c|-command|\/c)$/i.test(w)) + 1);
  }
  const cmd = basename(words[0] ?? "").toLowerCase().replace(/\.exe$/, "");
  const targets = [];
  for (let i = 1; i < words.length; i++) {
    if (valueFlags.test(words[i])) i++;
    else if (!words[i].startsWith("-") && !/^\/[a-z]$/i.test(words[i])) targets.push(words[i]);
  }
  if (["cd", "pushd", "set-location", "sl", "chdir"].includes(cmd)) {
    const to = expand(targets[0] ?? "~");
    dir = /[$%`]/.test(to) || (dir === null && !isAbsolute(to)) ? null : resolve(dir ?? cwd, to);
    continue;
  }
  const isFind = cmd === "find" && /\s-delete\b|-exec\s+rm\b/.test(segment);
  if (!isFind && !["rm", "rmdir", "rd", "del", "erase", "unlink", "remove-item", "ri"].includes(cmd)) continue;
  for (const target of isFind ? targets.slice(0, 1) : targets) {
    const p = expand(target);
    if (/^[$%`]/.test(p) || (dir === null && !isAbsolute(p))) block(`can't tell what "${target}" deletes. Write the full path.`);
    const full = resolve(dir ?? cwd, p);
    if (inside(tmpdir(), full) && full !== resolve(tmpdir())) continue;
    if (!inside(root, full)) block(`"${target}" is outside this project.`);
    if ((full === root && !isFind) || (basename(full) === "*" && dirname(full) === root)) block("this deletes the whole project.");
    if (inside(join(root, ".git"), full)) block("this deletes git history.");
  }
}
