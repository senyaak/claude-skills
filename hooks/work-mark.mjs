// Keeps a session to one pull request, and reminds it once to say which.
// Called before a tool call and before a typed /senyaak-skills:work; argument: the folder to remember in.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const SKILL = 'senyaak-skills:work';
const KINDS = ['spec', 'implementation', 'review', 'merge', 'analysis', 'other'];
const USAGE = `Use: <link> <kind>. The link is https://github.com/<owner>/<repo>/pull/<n> or /issues/<n>, or none; the kind is one of ${KINDS.join(', ')}.`;
const KEPT_DAYS = 30;

/** @returns {{ target: string, isPull: boolean } | null} null when the words are no mark. */
function parse(words) {
  const [link = '', kind = '', ...rest] = words.trim().split(/\s+/);
  if (rest.length || !KINDS.includes(kind)) return null;
  if (link === 'none') return { target: 'none', isPull: false };
  const m = link.match(/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/(pull|issues)\/(\d+)(?:[/?#]\S*)?$/);
  return m && { target: `https://github.com/${m[1]}/${m[2]}/${m[3]}`, isPull: m[2] === 'pull' };
}

/** One file for each session, and one for each subagent. */
class Memory {
  constructor(folder, input) {
    this.folder = join(folder, 'work-marks');
    const plain = s => String(s).replace(/[^\w-]/g, '_');
    this.session = join(this.folder, `${plain(input.session_id)}.json`);
    this.own = input.agent_id ? join(this.folder, `${plain(input.session_id)}.${plain(input.agent_id)}.json`) : this.session;
  }

  read(file) {
    try {
      return JSON.parse(readFileSync(file, 'utf8'));
    } catch (e) {
      if (e.code === 'ENOENT') return {}; // not a failure: nothing was marked yet
      throw e;
    }
  }

  write(state) {
    if (!existsSync(this.own)) this.#forgetOld();
    mkdirSync(this.folder, { recursive: true });
    writeFileSync(this.own, JSON.stringify(state));
  }

  #forgetOld() {
    if (!existsSync(this.folder)) return;
    const oldest = Date.now() - KEPT_DAYS * 24 * 3600 * 1000;
    for (const name of readdirSync(this.folder)) {
      const file = join(this.folder, name);
      if ((statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? Infinity) < oldest) rmSync(file, { force: true });
    }
  }
}

/** @returns {string | null} why the mark is refused, or null when it is taken. */
function mark(memory, words) {
  const next = parse(words);
  if (!next) return `This is no work mark: "${words.trim().slice(0, 200)}". ${USAGE}`;
  const { mark: now, ...state } = memory.read(memory.own);
  const isFree = !now || now.target === 'none' || now.target.toLowerCase() === next.target.toLowerCase() || (!now.isPull && next.isPull);
  if (!isFree)
    return `This session works on ${now.target}, and one session works on one pull request, so that its cost can be told. `
      + `Start a new subagent for ${next.target} and have it mark itself, or ask the user for a new session. `
      + `Do not go on with ${next.target} here.`;
  memory.write({ ...state, mark: next });
  return null;
}

/** @returns {string | null} the reminder, the first time a session without a mark needs one. */
function remind(memory, cwd) {
  const own = memory.read(memory.own);
  if (own.mark || own.reminded || memory.read(memory.session).mark || !isRepository(cwd)) return null;
  memory.write({ ...own, reminded: true });
  return `This session has not said what it works on, so its cost cannot be told. Call the Skill tool now with skill "${SKILL}" `
    + `and args "<link> <kind>". ${USAGE} This is said once; then go on with the work.`;
}

function isRepository(folder) {
  for (let at = folder; at; at = dirname(at)) {
    if (existsSync(join(at, '.git'))) return true;
    if (dirname(at) === at) return false;
  }
  return false;
}

const input = JSON.parse(readFileSync(0, 'utf8'));
const memory = new Memory(process.argv[2], input);
const say = o => process.stdout.write(JSON.stringify(o));

if (input.hook_event_name === 'UserPromptExpansion') {
  const refusal = input.command_name === SKILL ? mark(memory, input.command_args ?? '') : null;
  if (refusal) say({ decision: 'block', reason: refusal });
} else if (input.tool_name === 'Skill') {
  const refusal = input.tool_input?.skill === SKILL ? mark(memory, input.tool_input.args ?? '') : null;
  if (refusal) say({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: refusal } });
} else {
  // Without a decision: whether the call may run is not this hook's to say.
  const reminder = remind(memory, input.cwd);
  if (reminder) say({ hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext: reminder } });
}
