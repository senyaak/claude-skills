---
name: work
description: Say which pull request or issue this session works on and which kind of work it does, so that its cost can be told later. Use as the first step of work on a pull request or an issue, in the main session and in each subagent, and again when the kind of work changes on the same pull request.
argument-hint: <link to the pull request or issue | none> <spec | implementation | review | merge | analysis | other>
---

Marked: `$ARGUMENTS`. The call itself is the mark; there is nothing more to do for it. Go on with the work.

- **Link**: the full `https://github.com/<owner>/<repo>/pull/<n>` or `/issues/<n>`; `none` when the work has neither.
- **Kind**: `spec` (an issue turned into a spec, the architect's work), `implementation`, `review`, `merge`,
  `analysis` (reading and answering), `other`.
- No pull request yet: mark the issue. Once the pull request is open, mark that.
- Another kind on the same pull request: call it again.
- **Another pull request does not go into this session.** Give it to a new subagent, which marks itself, or ask the
  user for a new session. A subagent without a mark counts for its session's.
