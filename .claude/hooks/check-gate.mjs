// Stop hook: Claude can't finish a turn while `npm run check` fails.
// Skips when there is no check script, when nothing changed since the last pass, on an untouched main,
// and while subagents are still working. Gives up after three failures on
// identical code, so a session that is truly stuck can still report back. CI is the backstop.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
// Exit code 2 would be ignored when the output happens to contain "No such file", so block through JSON.
const block = (reason) => { console.log(JSON.stringify({ decision: "block", reason })); process.exit(0); };
// A dev server left running is a "shell" task and must not switch the gate off.
if (input.background_tasks?.some((t) => t.type === "subagent" || t.type === "workflow")) process.exit(0);

const cwd = existsSync(input.cwd ?? "") ? input.cwd : process.env.CLAUDE_PROJECT_DIR || process.cwd();
const git = (args, env) => {
  const r = spawnSync("git", args, { cwd, encoding: "utf8", env: { ...process.env, ...env } });
  return r.status === 0 ? r.stdout.trim() : null;
};

const root = git(["rev-parse", "--show-toplevel"]) ?? process.env.CLAUDE_PROJECT_DIR;
if (!root) process.exit(0);
const pkg = join(root, "package.json");
if (!existsSync(pkg)) process.exit(0);
try {
  if (!JSON.parse(readFileSync(pkg, "utf8").replace(/^\uFEFF/, "")).scripts?.check) process.exit(0);
} catch {
  block("package.json is not valid JSON. Fix it before finishing.");
}

// A session that only answered questions on main has nothing to fix.
if (git(["-C", root, "branch", "--show-current"]) === "main" && git(["-C", root, "status", "--porcelain"]) === "") process.exit(0);

// Hash the whole working tree (untracked files included) through a throwaway index.
const gitDir = git(["-C", root, "rev-parse", "--absolute-git-dir"]);
if (!gitDir) process.exit(0);
const index = join(gitDir, `check-gate-index-${process.pid}`);
if (existsSync(join(gitDir, "index"))) copyFileSync(join(gitDir, "index"), index);
const env = { GIT_INDEX_FILE: index };
// If a file can't be added, the hash would describe older code, so don't trust it.
const tree = git(["-C", root, "add", "-A"], env) === null ? null : git(["-C", root, "write-tree"], env);
rmSync(index, { force: true });

const stateFile = join(gitDir, "check-gate.json");
let state = {};
try { state = JSON.parse(readFileSync(stateFile, "utf8")); } catch {}
if (tree && state.passed === tree) process.exit(0);

// Claude Code cancels this hook after 10 minutes without a decision, so stop the check before that.
const run = spawnSync("npm run check", { cwd: root, shell: true, timeout: 9 * 60_000, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, env: { ...process.env, CI: "1" } });
if (run.status === 0) {
  writeFileSync(stateFile, JSON.stringify({ passed: tree }));
  process.exit(0);
}

const failures = state.failures && state.failed === tree ? state.failures + 1 : 1;
writeFileSync(stateFile, JSON.stringify({ failed: tree, failures }));
if (failures > 3) {
  console.log(JSON.stringify({ systemMessage: "Stopped with `npm run check` still FAILING after three attempts without a code change." }));
  process.exit(0);
}
const output = `${run.stdout ?? ""}\n${run.stderr ?? ""}`.trim().split("\n").slice(-80).join("\n").slice(-8000);
const what = run.error?.code === "ETIMEDOUT" ? "took longer than 9 minutes and was stopped. Make it faster" : "fails";
block(`\`npm run check\` ${what}. Fix the cause (not the test) before finishing. If you can't, say exactly what is broken.\n\n${output}`);
