// node --test hooks/
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const HOOK = fileURLToPath(new URL('./work-mark.mjs', import.meta.url));
const PR = 'https://github.com/o/r/pull/';
const ISSUE = 'https://github.com/o/r/issues/';
let root, repo;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'work-mark-'));
  repo = join(root, 'repo');
  mkdirSync(join(repo, '.git'), { recursive: true });
  mkdirSync(join(repo, 'src'));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

function run(input) {
  const r = spawnSync(process.execPath, [HOOK, join(root, 'data')], {
    input: JSON.stringify({ session_id: 's1', cwd: join(repo, 'src'), hook_event_name: 'PreToolUse', ...input }), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout ? JSON.parse(r.stdout) : null;
}
const mark = (args, more) => run({ tool_name: 'Skill', tool_input: { skill: 'senyaak-skills:work', args }, ...more });
const edit = more => run({ tool_name: 'Edit', tool_input: { file_path: 'a' }, ...more });
const taken = answer => assert.equal(answer, null);
const refused = (answer, words) => {
  assert.equal(answer.hookSpecificOutput.permissionDecision, 'deny');
  assert.match(answer.hookSpecificOutput.permissionDecisionReason, words);
};

test('a session goes on to another kind of work on its pull request', () => {
  taken(mark(`${PR}12 implementation`));
  taken(mark(`${PR}12 merge`));
  taken(mark(`https://github.com/O/R/pull/12/files review`));
});

test('another pull request is refused and sent to a subagent', () => {
  taken(mark(`${PR}12 review`));
  refused(mark(`${PR}13 review`), /pull\/12.*subagent.*pull\/13/s);
  refused(mark(`${ISSUE}5 spec`), /pull\/12/);
  refused(mark('none other'), /pull\/12/);
  taken(mark(`${PR}12 merge`));
});

test('an issue, or none, gives way to a pull request', () => {
  taken(mark('none analysis'));
  taken(mark(`${ISSUE}5 spec`));
  refused(mark(`${ISSUE}6 spec`), /issues\/5/);
  taken(mark(`${PR}12 implementation`));
  refused(mark(`${PR}13 implementation`), /pull\/12/);
});

test('each subagent and each session has a mark of its own', () => {
  taken(mark(`${PR}12 review`));
  taken(mark(`${PR}13 review`, { agent_id: 'a1' }));
  taken(mark(`${PR}14 review`, { agent_id: 'a2' }));
  refused(mark(`${PR}14 review`, { agent_id: 'a1' }), /pull\/13/);
  taken(mark(`${PR}13 review`, { session_id: 's2' }));
});

for (const words of ['', PR + '12', '12 review', `${PR}12 coding`, `${PR}12 review now`, 'https://example.com/o/r/pull/12 review', `${PR}x review`])
  test(`"${words}" is no mark`, () => refused(mark(words), /<link> <kind>.*implementation/));

test('a typed mark is held to the same rule', () => {
  const type = command_args => run({ hook_event_name: 'UserPromptExpansion', command_name: 'senyaak-skills:work', command_args });
  taken(type(`${PR}12 review`));
  const answer = type(`${PR}13 review`);
  assert.equal(answer.decision, 'block');
  assert.match(answer.reason, /pull\/12/);
});

test('a session without a mark is reminded once, and the call is not decided', () => {
  const { hookSpecificOutput: said } = edit();
  assert.match(said.additionalContext, /senyaak-skills:work/);
  assert.equal('permissionDecision' in said, false);
  taken(edit());
  taken(run({ tool_name: 'Bash', tool_input: { command: 'gh pr merge 12' } }));
});

test('a mark is still taken after the reminder, and none comes after a mark', () => {
  edit();
  taken(mark(`${PR}12 review`));
  taken(edit());
  taken(mark(`${PR}12 review`, { session_id: 's2' }));
  taken(edit({ session_id: 's2' }));
});

test('a subagent is reminded only when its session has no mark either', () => {
  assert.ok(edit({ agent_id: 'a1' }));
  taken(mark(`${PR}12 review`));
  taken(edit({ agent_id: 'a2' }));
});

test('outside a repository, and for another skill, nothing is said', () => {
  taken(edit({ cwd: root }));
  taken(run({ tool_name: 'Skill', tool_input: { skill: 'senyaak-skills:game-feel' } }));
});

test('what is older than 30 days is forgotten', () => {
  mark(`${PR}12 review`);
  const folder = join(root, 'data', 'work-marks');
  const old = new Date(Date.now() - 31 * 24 * 3600 * 1000);
  utimesSync(join(folder, 's1.json'), old, old);
  mark(`${PR}13 review`, { session_id: 's2' });
  assert.deepEqual(readdirSync(folder), ['s2.json']);
});

test('the plugin calls the hook for every tool it is about', () => {
  const { hooks } = JSON.parse(readFileSync(new URL('./hooks.json', import.meta.url), 'utf8'));
  const tools = hooks.PreToolUse.flatMap(h => h.matcher.split('|')).sort();
  assert.deepEqual(tools, ['Bash', 'Edit', 'NotebookEdit', 'PowerShell', 'Skill', 'Write']);
  assert.equal(hooks.UserPromptExpansion[0].matcher, 'senyaak-skills:work');
});
