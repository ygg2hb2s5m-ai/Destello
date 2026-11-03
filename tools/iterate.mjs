// Record one iteration: lint, build, run every test, commit locally.
// The version stays 0.1 during development and changes only when the owner asks; pushing to GitHub
// is a separate step (git push).
// Usage: node tools/iterate.mjs "Short summary" ["What changed and why, in plain sentences."]
//   The summary becomes the commit's subject, "Iteration N: …", at most 72 characters in all; the
//   details become its body, wrapped at 72 columns, as Git and GitHub show them. COMMIT_TRAILER (env)
//   adds trailers after the body.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url).pathname;
const file = new URL('../iterations.json', import.meta.url);
const run = (cmd) => execSync(cmd, { cwd: root, stdio: 'inherit' });
const out = (cmd) => execSync(cmd, { cwd: root }).toString().trim();

const [title = '', ...more] = process.argv.slice(2).map((x) => x.trim());
const details = more.filter(Boolean).join('\n\n');
if (!title) { console.error('Usage: node tools/iterate.mjs "Short summary" ["Details"]'); process.exit(2); }

if (!out('git status --porcelain')) { console.log('Nothing changed, so no iteration was recorded.'); process.exit(0); }

// Count first; restore the file if the build or tests fail.
const before = readFileSync(file, 'utf8'), st = JSON.parse(before);
st.iteration += 1;
const subject = `Iteration ${st.iteration}: ${title}`;
if ([...subject].length > 72) { console.error(`The subject has ${[...subject].length} characters; keep it to 72 and put the rest in the details:\n${subject}`); process.exit(2); }
st.log.push({ n: st.iteration, change: title, ...(details && { details }) });
writeFileSync(file, JSON.stringify(st, null, 1) + '\n');
try { run('npx eslint .'); run('node tools/build.mjs'); run('node tools/test.mjs'); } catch { writeFileSync(file, before); process.exit(1); }

// Git's convention: a short subject, a blank line, then the body wrapped at 72 columns.
const wrap = (text) => text.split('\n').map((line) => {
  const lines = [];
  let cur = '';
  for (const w of line.split(' ')) {
    if (cur && [...`${cur} ${w}`].length > 72) { lines.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w;
  }
  return [...lines, cur].join('\n');
}).join('\n');
const message = [subject, details && wrap(details), process.env.COMMIT_TRAILER].filter(Boolean).join('\n\n');
run('git add -A');
execSync('git commit -q -F -', { cwd: root, input: message });
console.log(`Iteration ${st.iteration} committed locally (version ${st.version}).`);
