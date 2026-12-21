---
name: spec-writing
description: Write or edit a behaviour spec together with the owner (files of numbered requirements R1..Rn with MUST rules and WHEN/THEN scenarios, a mermaid diagram, links to sibling spec files and terms.md). Use whenever creating, editing, splitting, moving or reviewing such spec files, and before reporting spec changes to the owner.
---

# Writing a spec with the owner

The spec describes how the system behaves **now**, in the owner's words. The owner decides the
rules; you write them down cleanly and point out gaps. Most damage comes from three habits:
inventing authority, leaving traces of editing in the text, and deciding things that are the
owner's to decide. The rules below exist to stop those.

## 1. Never invent a rule, an agreement or a precedent

- A "rule", "convention", "as we agreed", "по нашему правилу" exists only if you can point at it:
  a file and line in the repo, or the owner's message in this conversation. If you cannot quote it,
  it does not exist: do not cite it, do not act on it.
- Never justify what you did or did not do with a rule you cannot quote. If you skipped something
  because you were unsure, say exactly that: "I did not renumber; should I?"
- Do not turn your own preference into a rule. Write it as a proposal and let the owner decide.

## 2. The spec holds the current state only, no editing history

- No notes about what moved, what was renamed, what numbers are unused, what an earlier draft said,
  "now", "no longer", "was previously". History lives in git and in the chat.
- When a requirement moves to another file, it leaves no trace in the old one except a normal link
  where the reader needs it.
- No TODO, FIXME, "to be decided" inside requirements. Open questions go to the owner in chat, or
  into a status line in the header only if the owner asked for one.

## 3. Numbering stays whole while the spec is a draft

- Requirements are R1..Rn without gaps; scenarios restart at S1 under each requirement, without
  gaps.
- When requirements are removed, moved or reordered, renumber the file and, in the same pass, fix
  every reference to them: `(R5)` in this file, `file.md` R-refs in sibling files, the diagram
  caption. Grep the whole spec folder for each old number before you finish.
- Once the owner declares a file stable (code or tests cite its numbers), ask before renumbering.
  Until then, renumber freely.

## 4. The owner decides the rules of the system

- If the behaviour is not settled by the owner's words or an existing spec file, do not fill it
  in with something plausible. Ask, with 2-3 concrete options and what each would mean.
- Do not quietly "improve" a rule while rewording it. A change of meaning is a question, not an
  edit.
- The status header (e.g. "read through by the owner on <date>") states only what the owner did
  and said. Never mark a file reviewed, tested or complete on your own.

## 5. Format of a requirement

- Heading: `## Rn. <the rule as one plain sentence>`.
- Body: the normative part uses MUST / MUST NOT; explanation stays short and below or around it.
- At least one scenario per requirement: `- **Sn.** WHEN <concrete situation> THEN <observable
  result>`. Each scenario is testable as written: concrete inputs, one observable outcome, no
  "should usually".
- Cover the edge cases the rule implies: zero, one, many; the refused path; the boundary.
- Code identifiers (fields, classes, moments, calls) in backticks, spelled exactly as in the code
  or in the file that defines them. Plain words come from `terms.md`; one term, one meaning, in
  every file.
- A term or field is defined or linked before (or where) it is first used, never only later.
- Links to sibling files must point to files that exist; a topic file that does not exist yet is
  named as "to come", not linked.

## 6. Diagram and text agree

The mermaid diagram is part of the spec. After every edit, check it against the text: every step,
order, branch and boundary in the diagram matches a requirement, and the caption's claims (e.g.
"the part from X to Y is the table") match what the subgraphs actually enclose.

## 7. Before you hand the spec back

1. **Mechanical pass** (grep, not memory):
   - R and S numbering contiguous in every touched file;
   - every `(Rn)` and cross-file reference resolves to the right requirement;
   - every markdown link target exists;
   - no history words, TODO, "now", "moved", "no longer", "unused" in the text;
   - every backticked identifier is spelled the same everywhere.
2. **Cold read**: have a fresh subagent read the touched files with only this checklist and
   report contradictions, undefined terms, untestable scenarios, diagram/text mismatches and
   rules that appear nowhere in the owner's words. Give it the files, not your conclusions.
   Fix what is real.
3. **Report to the owner** in chat, plainly:
   - what changed, file by file;
   - what you did not do and why (no invented reasons);
   - open questions that only the owner can answer.
