---
name: failures-pass
description: Bring a project's error handling to one rule - no catch swallows an error - in two passes, with a guard in CI that keeps it so. Every catch hands the error on, reports it through its layer's one reporter, or is marked "not a failure" with the reason. Use when asked to clean up swallowed errors or empty catch blocks, to add a catch guard, or when a project adopts a failures rule. TypeScript/JavaScript first; the method fits any language with exceptions.
---

# No swallowed errors: bringing a project to the rule

When a catch drops an error, a broken action becomes nothing at all: the person sees no message, and a test waits out its
timeout instead of failing with the cause.

If the project has a failures rule of its own (for example `.claude/rules/failures.md`), that rule wins over the short form
below, its names and places included.

## The rule in short

Every catch is one of three:

1. **Hands it on**: `throw` (wrapped or not), `reject(e)`, a handler the caller gave (`onError(..., e)`), or the error
   returned or posted as a value.
2. **Reports it** through its layer's one reporter, which says what was being done and what went wrong, where the person
   looks and where a test fails on it. A line only in the log, or only in a form's error field, is not enough.
3. **Is marked** with a comment inside the handler, `not a failure: <why>`: a probe whose "no" is the answer, a cleanup the
   next run retries.

Two classes carry the rest:

- `Refusal`: the app says no by one of its own rules (a name taken, a thing held by another). It is worded for the person to
  act on, logged as a refusal, and a test expects it by name.
- `UnknownFailure(what, cause)`: not understood yet. It is loud everywhere: on screen, in the log, in a test. Each one is a
  place still to be decided, and their count only goes down.

A "may not exist yet" catch tests for exactly that (`ENOENT`) and hands on anything else. A raw error (stack, SQL, path,
stderr) never reaches a client: the detail goes to the log, a short message to the person.

## The work

1. **Reporters.** One per layer: the UI, a server or main process, shared library code. Write down in the project's docs which
   function is whose. Add `Refusal` and `UnknownFailure`.
2. **The guard.** A script over every catch of the project's code (`catch` blocks and `.catch(...)` handlers alike). It fails
   on a catch that neither hands on, reports, nor carries the marker, and it counts `UnknownFailure`s against a stored number
   that only goes down. Run it in CI.
3. **First pass, mechanical.** Every catch gets one of the three. What is not understood on sight becomes
   `throw new UnknownFailure(what, e)`. Commit this pass alone; the guard goes green on it.
4. **Second pass, as the runs show.** Each `UnknownFailure` a run hits gets its kind: a class and a message of its own.
   Refusals come first, since the tests of refusals are the first to go red. One kind per commit.
