# claude-skills

Agent Skills for [Claude Code](https://code.claude.com), packaged as a plugin marketplace.

| skill | what it teaches |
|---|---|
| [`game-feel`](skills/game-feel/SKILL.md) | Game feel and game-design know-how: hitstop, screen shake, flash, squash & stretch, particles, sound variation, camera; platformer forgiveness (coyote time, jump buffer); shooter, card game, puzzle, RTS, RPG, auto-battler, tower defense, roguelite, metroidvania, idle and racing polish; jam/web-game essentials. Starting numbers and Phaser 4 snippets ([handbook](skills/game-feel/handbook.md)). |
| [`ui-testing`](skills/ui-testing/SKILL.md) | UI / e2e / game tests that never wait on timers: actions expose promises or events, apps have explicit `loading -> ready \| error` states, heavy work runs off the main thread, games run on a virtual clock with manual stepping and a seeded RNG ([reference](skills/ui-testing/reference.md)). |
| [`spec-writing`](skills/spec-writing/SKILL.md) | Writing behaviour specs with the owner: numbered R1..Rn requirements with MUST rules and WHEN/THEN scenarios, a mermaid diagram, no invented rules, no editing history in the text. |
| [`failures-pass`](skills/failures-pass/SKILL.md) | Bringing a project to "no catch swallows an error": every catch hands the error on, reports it, or is marked `not a failure: <why>`; reporters per layer, a guard in CI, two passes. |
| [`work`](skills/work/SKILL.md) | Says which pull request or issue a session works on and which kind of work it does (`/senyaak-skills:work <link> <kind>`), so that its cost can be told from the session's log. |

## The hook

The plugin also brings one hook, [`hooks/work-mark.mjs`](hooks/work-mark.mjs), which needs `node`:

- One session works on one pull request, and so does each subagent: a mark for a second one is refused, with the
  advice to give it to a new subagent or a new session.
- A session without a mark is reminded once, inside a git repository, when it is about to change a file with a file
  tool or to run `gh pr`. The hook never decides whether that call may run.

It remembers the marks in the plugin's data folder, for 30 days, and sends nothing anywhere.
Tests: `node --test hooks/work-mark.test.mjs`.

## Install

For yourself (every project), in Claude Code:

```
/plugin marketplace add senyaak/claude-skills
/plugin install senyaak-skills@senyaak-skills
```

For everyone working in a repository, commit this to its `.claude/settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "senyaak-skills": { "source": { "source": "github", "repo": "senyaak/claude-skills" }, "autoUpdate": true }
  },
  "enabledPlugins": { "senyaak-skills@senyaak-skills": true }
}
```

Then each person runs once per clone: `claude plugin install senyaak-skills@senyaak-skills --scope project`
(the marketplace is only read in folders the user trusts).

Skills load automatically when their description matches the task; to call one by hand: `/senyaak-skills:game-feel`,
`/senyaak-skills:ui-testing`, `/senyaak-skills:spec-writing`, `/senyaak-skills:failures-pass`, `/senyaak-skills:work`.

Updates: `/plugin marketplace update senyaak-skills` (or `autoUpdate` as above). Versions follow the git commit.

## Layout

```
.claude-plugin/marketplace.json   the marketplace (one plugin: this repo, source "./")
.claude-plugin/plugin.json        the plugin manifest
skills/<name>/SKILL.md            one folder per skill, with its supporting files
hooks/hooks.json                  when the hook is called
hooks/work-mark.mjs               the hook, with its tests beside it
```
