// UserPromptExpansion hook: runs only when the user types /approve, never when Claude acts on its own.
// Records which pull request was approved and at exactly which commit.
import { spawnSync } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const input = JSON.parse(readFileSync(0, "utf8"));
const cwd = input.cwd || process.cwd();
const stop = (msg) => { console.error(msg); process.exit(2); };
const run = (cmd, args) => {
  const r = spawnSync(cmd, args, { cwd, encoding: "utf8" });
  if (r.status !== 0) stop(`Not approved: ${(r.stderr || r.error?.message || "command failed").trim()}`);
  return r.stdout.trim();
};

// Whatever happens below, an older approval must not stay valid.
const file = join(resolve(cwd, run("git", ["rev-parse", "--git-common-dir"])), "pr-approval.json");
rmSync(file, { force: true });

const arg = String(input.command_args ?? "").trim().replace(/^#/, "");
if (arg && !/^\d+$/.test(arg)) stop("Usage: /approve <pull request number>");
let number = arg;
if (!number) {
  const open = JSON.parse(run("gh", ["pr", "list", "--state", "open", "--json", "number,title"]));
  if (open.length !== 1) stop(open.length ? `Which one? ${open.map((p) => `/approve ${p.number} (${p.title})`).join(", ")}` : "There is no open pull request.");
  number = String(open[0].number);
}
const pr = JSON.parse(run("gh", ["pr", "view", number, "--json", "number,title,state,headRefOid,baseRefName"]));
if (pr.state !== "OPEN") stop(`Pull request #${number} is ${pr.state.toLowerCase()}.`);
if (pr.baseRefName !== "main") stop(`Pull request #${number} targets ${pr.baseRefName}, not main.`);

writeFileSync(file, JSON.stringify({ number: pr.number, sha: pr.headRefOid, at: Date.now() }));
console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "UserPromptExpansion", additionalContext: `The user approved pull request #${pr.number} "${pr.title}" at commit ${pr.headRefOid.slice(0, 7)}.` } }));
