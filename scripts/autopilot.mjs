// Build an approved spec unattended: node scripts/autopilot.mjs specs/001-name.md [--budget 25]
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { basename } from "node:path";

const args = process.argv.slice(2);
const i = args.indexOf("--budget");
const budget = i >= 0 ? Number(args.splice(i, 2)[1]) : 25;
const spec = args[0]?.replaceAll("\\", "/");

const fail = (msg) => { console.error(msg); process.exit(1); };
if (!spec || !(budget > 0)) fail("Usage: node scripts/autopilot.mjs specs/001-name.md [--budget 25]");
if (!/^[\w./-]+$/.test(spec)) fail(`Spec not found: ${spec}`);
if (!existsSync(spec)) {
  // After an interruption the spec may only be on its own branch.
  const branch = `feat/${basename(spec, ".md")}`;
  const found = spawnSync("git", ["cat-file", "-e", `${branch}:${spec}`]).status === 0;
  fail(found ? `${spec} is on ${branch}. Run \`git switch ${branch}\`, then this command again.` : `Spec not found: ${spec}`);
}
if (!/^Status: (?:approved|built|partial)\s*$/m.test(readFileSync(spec, "utf8"))) fail(`${spec} is not "Status: approved". Run /spec first.`);

if (spawnSync(process.execPath, ["scripts/check-env.mjs"], { stdio: "inherit" }).status !== 0) fail("Fill those in first, or mark them # optional in .env.example.");

const goal = `/goal Use the build skill on ${spec} and follow it to the end. Met when the conversation shows all of these: \
npm run check and npm run e2e output passing on the final code; an evaluator agent verdict for every acceptance criterion; \
and either the URL of an open pull request with its CI checks passing, or a final report if there is no origin remote. \
Also met if every criterion or CI check that is still open has been reported as blocked with a specific reason, or if the build skill finds the spec is already merged. Stop after 60 turns.`;

console.log(`Building ${spec} (cap: about $${budget} of estimated usage). Ctrl+C stops it.\n`);
const child = spawn("claude", ["-p", goal, "--permission-mode", "auto", "--max-budget-usd", String(budget), "--output-format", "stream-json", "--verbose"], {
  stdio: ["ignore", "pipe", "inherit"],
  // By default a headless run stops background agents, such as the evaluator, after 10 quiet minutes.
  env: { ...process.env, CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS: "3600000" },
});
child.on("error", (e) => fail(`Could not start claude: ${e.message}`));

let buffer = "";
child.stdout.setEncoding("utf8");
child.stdout.on("data", (chunk) => {
  buffer += chunk;
  const lines = buffer.split("\n");
  buffer = lines.pop();
  for (const line of lines) {
    let m;
    try { m = JSON.parse(line); } catch { continue; }
    if (m.type === "assistant" && !m.parent_tool_use_id) {
      for (const c of m.message.content) {
        if (c.type === "text") console.log(`\n${c.text}`);
        if (c.type === "tool_use") console.log(`  - ${c.name}: ${c.input.description ?? c.input.file_path ?? c.input.skill ?? ""}`);
      }
    }
    if (m.type === "result") console.log(`\nFinished: ${m.subtype}, about $${(m.total_cost_usd ?? 0).toFixed(2)}. Resume with: claude --resume ${m.session_id}`);
  }
});
child.on("close", (code) => process.exit(code ?? 1));
