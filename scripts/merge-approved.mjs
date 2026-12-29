// Merges the pull request the user approved with /approve, once CI is green, then tidies up.
// Refuses if nothing was approved or the code changed after approval.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";

const REQUIRED = ["check", "security"];
const run = (cmd, args) => spawnSync(cmd, args, { encoding: "utf8" });
const fail = (msg) => { console.error(`NOT MERGED: ${msg}`); process.exit(1); };
const must = (cmd, args) => {
  const r = run(cmd, args);
  if (r.status !== 0) fail(`${cmd} ${args.slice(0, 3).join(" ")}: ${(r.stderr || r.error?.message || "").trim()}`);
  return r.stdout.trim();
};

const file = join(resolve(must("git", ["rev-parse", "--git-common-dir"])), "pr-approval.json");
if (!existsSync(file)) fail("no approval on record. The user has to type /approve <number>.");
const { number, sha, at } = JSON.parse(readFileSync(file, "utf8"));
if (Date.now() - at > 24 * 3600_000) fail("the approval is more than a day old. Ask the user to approve again.");

const pause = (seconds) => new Promise((done) => setTimeout(done, seconds * 1000));
// One network hiccup shouldn't end a long wait.
async function view() {
  for (let attempt = 1; ; attempt++) {
    const r = run("gh", ["pr", "view", String(number), "--json", "state,headRefOid,headRefName,baseRefName,mergeable,mergeCommit,url,isCrossRepository"]);
    if (r.status === 0) return JSON.parse(r.stdout);
    if (attempt === 5) return null;
    await pause(attempt * 5);
  }
}
const deadline = Date.now() + 25 * 60_000;
let pr;
for (;;) {
  pr = await view();
  if (!pr) fail("GitHub can't be reached.");
  if (pr.state !== "OPEN") fail(`#${number} is already ${pr.state.toLowerCase()}.`);
  if (pr.headRefOid !== sha) fail(`#${number} changed after approval (${sha.slice(0, 7)} -> ${pr.headRefOid.slice(0, 7)}). Ask the user to review and approve again.`);
  if (pr.baseRefName !== "main") fail(`#${number} no longer targets main.`);
  if (pr.mergeable === "CONFLICTING") fail("it conflicts with main.");
  const r = run("gh", ["pr", "checks", String(number), "--json", "name,bucket"]);
  let checks = [];
  try { checks = JSON.parse(r.stdout); } catch {}
  const bad = checks.filter((c) => c.bucket === "fail" || c.bucket === "cancel");
  if (bad.length) fail(`CI failed: ${bad.map((c) => c.name).join(", ")}. See gh pr checks ${number}.`);
  if (REQUIRED.every((n) => checks.some((c) => c.name === n && c.bucket === "pass")) && pr.mergeable === "MERGEABLE") break;
  if (Date.now() > deadline) fail("CI did not finish within 25 minutes.");
  await pause(10);
}

must("gh", ["pr", "merge", String(number), "--squash", "--match-head-commit", sha]);
rmSync(file, { force: true });
let merged = await view();
for (let i = 0; i < 6 && merged?.state !== "MERGED"; i++) { await pause(5); merged = await view(); }
if (merged?.state !== "MERGED") {
  console.log(`MERGE REQUESTED, not confirmed yet: ${pr.url}. Check the pull request before doing anything else.`);
  process.exit(0);
}
console.log(`MERGED: ${pr.url} as commit ${merged.mergeCommit?.oid}`);

const branch = pr.headRefName;
if (!pr.isCrossRepository && branch !== "main") {
  const r = run("gh", ["api", "-X", "DELETE", `repos/{owner}/{repo}/git/refs/heads/${branch}`]);
  if (r.status === 0) console.log(`Deleted the remote branch ${branch}.`);
}
if (run("git", ["status", "--porcelain"]).stdout.trim()) {
  console.log("Local files have uncommitted changes, so the local branches were left alone.");
} else if (run("git", ["switch", "main"]).status !== 0 || run("git", ["pull", "--ff-only", "--prune"]).status !== 0) {
  console.log("Local main was not updated: it is checked out in another folder, or has its own commits. Pull there.");
} else {
  const local = run("git", ["rev-parse", "--verify", "--quiet", `refs/heads/${branch}`]).stdout.trim();
  if (local === sha) run("git", ["branch", "-D", branch]);
  console.log("Local main is up to date.");
}
