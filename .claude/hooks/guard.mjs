// PreToolUse hook for shell commands. Everything runs without asking, except these few:
//   1. deleting this whole project, its git history, its real .env files, or anything outside it (the temp folder is fine)
//   2. force pushing, pushing to main, merging without /approve, deleting the repo or loosening its protection
//   3. publishing a package or deploying to production
//   4. showing the contents of real .env files
// It splits the command into words and checks what would run. It can't see inside scripts or programs,
// so it is a seat belt, not a security boundary.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";

const input = JSON.parse(readFileSync(0, "utf8"));
const cwd = input.cwd || process.cwd();
const root = resolve(process.env.CLAUDE_PROJECT_DIR || cwd);
const win = process.platform === "win32";
const block = (why) => {
  console.error(`Blocked by .claude/hooks/guard.mjs: ${why} Don't work around this. Use a safer way, or ask the user to run it.`);
  process.exit(2);
};

const powershell = input.tool_name === "PowerShell"; // there a backtick escapes, in Bash it runs a command

// --- Split a command line into segments: { words, piped, reads, writes } ---
function parse(src) {
  const segments = [];
  let seg, word, skip; // skip: "reads" or "writes" when the next word is a redirect target, not an argument
  const start = (piped = false) => { seg = { words: [], piped, reads: [], writes: [] }; word = null; skip = null; };
  const add = (s) => { word = (word ?? "") + s; };
  const endWord = () => {
    if (word === null) return;
    if (skip) { seg[skip].push(word); skip = null; } else seg.words.push(word);
    word = null;
  };
  const endSegment = (piped = false) => { endWord(); if (seg.words.length || seg.writes.length) segments.push(seg); start(piped); };
  const inline = (inner) => {
    segments.push(...parse(inner));
    add(/^\s*git rev-parse --show-toplevel\s*$/.test(inner) ? root : /^\s*pwd\s*$/.test(inner) ? "${PWD}" : "$(…)");
  };
  const substitution = (open) => { // src[open] is the "(" of $( ... )
    let depth = 0, end = open;
    for (; end < src.length; end++) { if (src[end] === "(") depth++; if (src[end] === ")" && --depth === 0) break; }
    inline(src.slice(open + 1, end));
    return end;
  };
  const backticks = (open) => {
    const j = src.indexOf("`", open + 1), end = j < 0 ? src.length : j;
    inline(src.slice(open + 1, end));
    return end;
  };
  start();
  for (let i = 0; i < src.length; i++) {
    const c = src[i], next = src[i + 1] ?? "";
    if (c === "'") {
      const j = src.indexOf("'", i + 1), end = j < 0 ? src.length : j;
      add(src.slice(i + 1, end));
      i = end;
    } else if (c === '"') {
      add("");
      for (i++; i < src.length && src[i] !== '"'; i++) {
        if (src[i] === "\\" && /["$`]/.test(src[i + 1] ?? "")) add(src[++i]);
        else if (src[i] === "$" && src[i + 1] === "(") i = substitution(i + 1);
        else if (src[i] === "`" && !powershell) i = backticks(i);
        else add(src[i]);
      }
    } else if (c === "\\" && next === "\n") i++;
    else if (c === "\\" && /[\s"'$&|;()<>]/.test(next)) add(src[++i]);
    else if (c === "$" && next === "(") i = substitution(i + 1);
    else if (c === "`" && !powershell) i = backticks(i);
    else if (c === "$" && next === "{") {
      const j = src.indexOf("}", i), end = j < 0 ? src.length : j;
      add(src.slice(i, end + 1));
      i = end;
    } else if (c === "#" && word === null) {
      while (i + 1 < src.length && src[i + 1] !== "\n") i++;
    } else if (c === ">" || (c === "&" && next === ">")) {
      if (/^[\d*]$/.test(word ?? "")) word = null;
      endWord();
      if (c === "&") i++;
      while (/[>|]/.test(src[i + 1] ?? "")) i++;
      if (src[i + 1] === "&") { i++; while (/[\d-]/.test(src[i + 1] ?? "")) i++; } else skip = "writes";
    } else if (c === "<") {
      endWord();
      if (next === "(") i = substitution(i + 1); else { while (src[i + 1] === "<") i++; skip = "reads"; }
    } else if (c === "|") {
      if (next === "|") { i++; endSegment(); } else endSegment(true);
    } else if (/[&;\n()]/.test(c)) endSegment();
    else if (/[{}]/.test(c) && word === null && !/[\w.,]/.test(next)) endSegment();
    else if (/\s/.test(c)) endWord();
    else add(c);
  }
  endSegment();
  return segments;
}

// --- Paths ---
const vars = new Map([["home", [homedir()]], ["userprofile", [homedir()]], ["claude_project_dir", [root]], ["tmpdir", [tmpdir()]], ["temp", [tmpdir()]], ["tmp", [tmpdir()]]]);
const setVar = (name, values) => vars.set(name.toLowerCase(), values);
let dir = cwd, previousDir = cwd; // null when a cd can't be followed

// Every value a word can take, with known variables filled in.
function expand(word) {
  const m = word.match(/\$\{(\w+)\}|\$env:(\w+)|\$(\w+)|%(\w+)%/i);
  if (!m) return [word];
  const name = (m[1] ?? m[2] ?? m[3] ?? m[4]).toLowerCase();
  const values = name === "pwd" ? dir && [dir] : vars.get(name);
  if (!values || values.some((v) => v.includes("$"))) return [word];
  return values.flatMap((v) => expand(word.slice(0, m.index) + v + word.slice(m.index + m[0].length)));
}
const native = (p) => {
  p = p.replace(/^~(?=[\\/]|$)/, () => homedir()).replace(/^\/tmp(?=\/|$)/, () => tmpdir());
  return win ? p.replace(/^\/([a-z])(?=\/|$)/i, "$1:/") : p;
};
const paths = (word) => expand(word).map(native);
const full = (p) => resolve(dir ?? cwd, p);
const unknown = (p) => p.startsWith("$") || (dir === null && !isAbsolute(p));
// path.relative ignores case on Windows, plain string comparison doesn't.
const same = (a, b) => relative(a, b) === "";
const inside = (base, path) => { const r = relative(base, path); return !/^\.\.(?:[\\/]|$)/.test(r) && !isAbsolute(r); };
const ours = (path) => inside(root, path) || (inside(tmpdir(), path) && !same(tmpdir(), path));

// Real key files: .env, .env.local, .env* and so on, but not .env.example or .env.development.
const keys = (word) => /^\.env(?:$|[.*?])/.test(nameOf(word)) && !/^\.env\.(?:example|development)$/.test(nameOf(word));

function checkDelete(word, recursive) {
  if (keys(word)) block("that file holds the user's keys and git can't bring it back.");
  for (const p of paths(word)) {
    if (unknown(p)) {
      if (recursive) block(`can't tell what "${word}" deletes. Write the full path.`);
      continue;
    }
    const target = full(p);
    if (!ours(target)) block(`"${word}" is outside this project.`);
    if (same(root, target) || (/^(?:\*|\.\*|\*\.\*)$/.test(basename(target)) && same(root, dirname(target)))) block("this deletes the whole project.");
    if (inside(join(root, ".git"), target) && !target.endsWith(".lock")) block("this deletes git history.");
  }
}

// --- Commands ---
const DELETE = /^(?:rm|rmdir|rd|del|erase|unlink|remove-item|ri|rimraf|del-cli|shred)$/;
const VALUE_FLAG = /^-(?:erroraction|ea|filter|include|exclude)$/i;
const nameOf = (w) => basename((w ?? "").replace(/\\/g, "/")).toLowerCase().replace(/\.(?:exe|cmd|ps1)$/, "");
const has = (words, ...flags) => words.some((w) => flags.includes(w.toLowerCase()));
const flagValue = (words, re) => { const i = words.findIndex((w) => re.test(w)); return i < 0 ? undefined : words[i + 1]; };
function args(words) {
  const out = [];
  for (let i = 1; i < words.length; i++) {
    if (words[i] === "--") { out.push(...words.slice(i + 1)); break; }
    if (VALUE_FLAG.test(words[i])) i++;
    else if (!words[i].startsWith("-") && !(win && /^\/{1,2}[a-z]$/i.test(words[i]))) out.push(...words[i].split(","));
  }
  return out.filter(Boolean);
}

function checkPush(words) {
  let i = 1, at = dir ?? cwd;
  for (; words[i]?.startsWith("-"); i++) {
    if (words[i] === "-C") at = resolve(at, paths(words[++i] ?? "")[0]);
    else if (words[i] === "-c") i++;
  }
  if (words[i] === "clean" && words.slice(i + 1).some((w) => /^-[a-z]*x/i.test(w)) && !words.slice(i + 1).some((w) => /^(?:-[a-z]*n[a-z]*|--dry-run)$/i.test(w))) block("git clean -x also deletes .env.local, which git can't bring back. Leave out the x.");
  if (words[i] !== "push") return;
  const rest = words.slice(i + 1);
  const short = (letter) => rest.some((w) => /^-[a-z]+$/i.test(w) && w.includes(letter));
  if (short("n") || has(rest, "--dry-run")) return;
  if (short("f") || rest.some((w) => /^(?:--force|--mirror|\+)/.test(w))) block("force push can destroy published work.");
  if (has(rest, "--all", "--branches")) block("this pushes main too. Name the branch.");
  const refs = rest.filter((w, k) => !w.startsWith("-") && !/^(?:-o|--push-option|--repo)$/.test(rest[k - 1] ?? "")).slice(1);
  const branches = refs.length ? refs.map((r) => r.split(":").pop().replace(/^(?:refs\/)?heads\//, "")) : ["HEAD"];
  const current = () => spawnSync("git", ["branch", "--show-current"], { cwd: at, encoding: "utf8" }).stdout?.trim();
  if (branches.some((b) => (/^(?:HEAD|@)$/.test(b) ? current() : b) === "main")) block("main only changes through a pull request.");
}

function checkGh(all) {
  const rest = all.filter((w, i) => !/^(?:-R|--repo)(?:=|$)/.test(w) && !/^(?:-R|--repo)$/.test(all[i - 1] ?? ""));
  const merging = "merging happens only through /approve, typed by the user.";
  if (rest[0] === "pr" && rest[1] === "merge") block(merging);
  if (rest[0] === "repo" && /^(?:delete|edit|archive|rename)$/.test(rest[1] ?? "")) block("changing or deleting the repository needs the user.");
  if (rest[0] !== "api") return;
  if (rest.some((w) => /\/merge$|mergePullRequest|enablePullRequestAutoMerge/.test(w))) block(merging);
  const method = flagValue(rest, /^(?:-X|--method)$/) ?? rest.map((w) => w.match(/^(?:-X|--method=)(\w+)$/)?.[1]).find(Boolean) ?? "";
  if (/^(?:DELETE|PUT|PATCH)$/i.test(method) && rest.some((w) => /\/(?:rulesets|protection)\b/.test(w))) block("only the user may loosen the protection of main.");
  if (/^DELETE$/i.test(method) && rest.some((w) => /^\/?repos\/[^/]+\/[^/]+\/?$/.test(w))) block("deleting the repository needs the user.");
}

function checkSegment(seg, earlier) {
  let words = seg.words.slice();
  // Drop prefixes, remembering simple variables.
  for (;;) {
    const first = words[0] ?? "", assign = first.match(/^\$?(\w+)=(.*)$/s);
    if (assign) { setVar(assign[1], expand(assign[2])); words.shift(); }
    else if (/^\$\w+$/.test(first) && words[1] === "=") { setVar(first.slice(1), expand(words[2] ?? "")); return; }
    else if (first === "for" && words[2] === "in") { setVar(words[1], words.slice(3).flatMap(expand)); return; }
    else if (/^(?:sudo|timeout|nice|env|stdbuf|winpty|time|nohup)$/.test(nameOf(first))) {
      words.shift();
      while (words[0]?.startsWith("-")) if (/^-(?:[ugknsCS]|-user|-signal|-kill-after|-adjustment)$/.test(words.shift())) words.shift();
      if (nameOf(first) === "timeout") words.shift();
    } else if (/^(?:do|then|else|elif|if|while|until|command|exec|export|!|\{)$/.test(first)) words.shift();
    else if (/^(?:npx|bunx)$/.test(nameOf(first))) { words.shift(); while (words[0]?.startsWith("-")) words.shift(); }
    else if (nameOf(first) === "xargs") {
      words.shift();
      while (words[0]?.startsWith("-")) if (/^-[InPLd]$/.test(words.shift())) words.shift();
      words = words.filter((w) => w !== "{}");
    } else break;
  }
  const forged = "only the user can approve a pull request.";
  if (seg.writes.some((w) => w.includes("pr-approval.json"))) block(forged);
  if (!words.length) return;
  const cmd = nameOf(words[0]), rest = words.slice(1), targets = args(words);

  if (/^(?:bash|sh|zsh|pwsh|powershell|cmd)$/.test(cmd)) {
    const i = rest.findIndex((w) => /^(?:-\w*c|-command|\/{1,2}c)$/i.test(w));
    if (i >= 0) checkAll(rest.slice(i + 1).join(" "));
    return;
  }
  if (/^(?:cd|pushd|set-location|sl|chdir)$/.test(cmd)) {
    const to = rest[0] === "-" ? previousDir : targets.length ? paths(targets[0])[0] : homedir();
    previousDir = dir;
    dir = to === null || unknown(to) ? null : full(to);
    return;
  }

  // 1. Deleting
  if (DELETE.test(cmd)) {
    const recursive = cmd === "rimraf" || cmd === "del-cli" || rest.some((w) => /^(?:-[a-z]*r[a-z]*|--recursive|\/{1,2}s)$/i.test(w));
    const named = targets.filter((t) => !t.startsWith("$_"));
    named.forEach((t) => checkDelete(t, recursive));
    if (!named.length) for (const source of earlier) { // names come from a pipe
      const lister = nameOf(source.words[0]);
      if (!/^(?:ls|dir|gci|get-childitem|find|fd|echo|printf)$/.test(lister)) continue;
      const list = args(source.words);
      for (const p of (lister === "find" ? list.slice(0, 1) : list.length ? list : ["."]).flatMap(paths)) if (!unknown(p) && !ours(full(p))) block(`"${p}" is outside this project.`);
    }
  }
  if (cmd === "find" && rest.some((w, i) => w === "-delete" || (/^-(?:exec|execdir|ok)$/.test(w) && DELETE.test(nameOf(rest[i + 1]))))) {
    for (const p of paths(targets[0] ?? ".")) if (!unknown(p) && !ours(full(p))) block(`"${p}" is outside this project.`);
  }

  // 2. The published repository
  if (cmd === "git") checkPush(words);
  if (cmd === "gh") checkGh(rest);
  const looking = /^(?:ls|dir|cat|head|tail|grep|egrep|rg|find|test|get-content|get-childitem|select-string)$/.test(cmd);
  if ((!looking && words.some((w) => !/\s/.test(w) && w.includes("pr-approval.json"))) || (cmd === "claude" && rest.some((w) => /^\s*\/approve\b/.test(w)))
    || (/^(?:node|deno|bun|python3?|py|perl|ruby)$/.test(cmd) && rest.some((w) => w.includes("pr-approval.json")))) block(forged);

  // 4. Keys
  const searching = /^(?:grep|egrep|rg|sed|awk|select-string|sls)$/.test(cmd); // its first argument is a pattern
  if (searching || /^(?:cat|type|gc|get-content|less|more|head|tail|bat|strings|base64|xxd|od|cp|copy|copy-item|mv|move|source|\.)$/.test(cmd) || (cmd === "git" && rest[0] === "add")) {
    if (seg.reads.concat(searching ? targets.slice(1) : targets).some(keys)) block("real keys stay with the user. node scripts/check-env.mjs says which are missing.");
  }

  // 3. Going live
  if (has(rest, "--dry-run")) return;
  if ((/^(?:npm|pnpm|yarn|bun)$/.test(cmd) && rest[0] === "publish")
    || (cmd === "vercel" && (has(rest, "--prod", "--production") || rest[0] === "promote"))
    || (cmd === "netlify" && has(rest, "--prod", "-p"))
    || (cmd === "wrangler" && rest.slice(0, 2).some((w) => /^(?:deploy|publish)$/.test(w)))
    || (/^(?:fly|flyctl|firebase)$/.test(cmd) && rest[0] === "deploy")
    || (/^(?:terraform|pulumi|cdk)$/.test(cmd) && /^(?:apply|up|deploy|destroy)$/.test(rest[0] ?? ""))) block("publishing and production deploys need the user.");
}

function checkAll(command) {
  // Heredoc bodies are data.
  const segments = parse(command.replace(/\r\n/g, "\n").replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\s|$)/g, "$3"));
  segments.forEach((seg, i) => checkSegment(seg, segments.slice(0, i)));
}
checkAll(String(input.tool_input?.command ?? ""));
