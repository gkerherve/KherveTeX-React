# Next improvements: a brief for whoever picks them up

Written 2026-11-28 at v598. Each task below stands on its own: do them one
at a time, in order, one commit each. Read `CLAUDE.md` first; its rules win
over anything here.

## Rules that are easy to get wrong

- Work on `dev` only. No worktree, no other branch.
- Every commit: set `package.json` `version` to `<N>.0.0` with N = the
  current number + 1, start the message with `v<N>: `, write it for the
  user (what they get, not which function changed), then push to
  `origin/dev`.
- Never build LaTeX strings outside `src/core/serializer.ts`.
  `src/core/` has no React, DOM or Tauri imports.
- Never touch `../KherveTeX` (the frozen Python app), `examples/word/*`,
  `.claude/launch.json`, or anything under `private/` in a commit.
- Before each commit: `npx tsc -b` and `npm test` must both pass. Say so
  only if you ran them.
- If a task turns out bigger or different from what is written here, stop
  and report rather than improvising a redesign.
- Rust cannot be compiled on this Mac (`cargo` is missing). Do not change
  files under `src-tauri/src` unless the task says so.

## How the page view works (what you need to know)

- `src/editor/layout.ts` decides the space above and below every block
  (`L.top`, `L.bottom`; the gap used is the larger of a block's top and the
  previous block's bottom). `src/editor/plugins.ts` turns that into inline
  styles. `src/editor/paginate.ts` places the page breaks.
- After a compile, `src/app/compile.ts` (`onCompileDone`) reads the PDF and
  tells the editor where each PDF page starts (`src/app/pageAnchors.ts`)
  and, since v596, gives it pictures of LaTeX blocks it cannot draw
  (`src/app/rawPictures.ts`, `src/core/synctex.ts`,
  `src/editor/rawLook.ts`).
- The desktop app runs in WebKit, the web version in Chrome. They differ:
  WebKit sets lines on whole pixels (`src/editor/lineSnap.ts`).

## Task 1 (small): slightly tighter word spacing in justified text

**Why.** A browser breaks a line at the natural space width; TeX lets
spaces shrink. The page view therefore sets a few percent more lines than
the PDF. Tested with `word-spacing: -0.05em` on 55 documents: 37 match the
PDF's page count instead of 35, none got worse.

**Do.** In `src/editor/plugins.ts`, find the line that builds
`text-align:${L.align};` (about line 370). When `L.align === 'justify'`
and the block is a body paragraph or list item, append
`word-spacing:-0.05em;` to the style. Do not apply it to headings, titles,
table cells, captions or raw blocks.

**Check.** Add a test beside the others in `tests/pageFit.test.ts` only if
the style string can be reached without a DOM; otherwise no new test.
Run `npx tsc -b` and `npm test`.

**Done when.** Justified paragraphs carry the style, nothing else does,
tests pass. Commit message should say last lines of paragraphs are set a
little tighter than printed, since that is the visible cost.

## Task 2 (small): appendices labelled as appendices

**Why.** After a raw `\appendix` block the PDF prints "Appendix A"; the
editor prints "Chapter 7".

**Do.** `src/editor/toc.ts` already notices `\appendix` (search for
`appendix = true`). `src/editor/layout.ts` numbers headings in its main
loop (search for `chapterNumber` and `chapter_label`). Make the layout do
what the contents list does: after a raw block matching
`/^\s*\\appendix\b/`, restart the chapter counter, number chapters A, B,
C, and use "Appendix" in place of "Chapter" for the label. In a class
without chapters, sections become A, B, C.

**Check.** A test in `tests/pageFit.test.ts`: a report with two chapters,
an `\appendix` raw block, then a chapter; expect the last heading's label
to be "Appendix A" and its sections "A.1".

## Task 3 (medium): cross-references to labels inside raw LaTeX

**Why.** "Algorithm \ref{alg:pgd}" shows "Algorithm ??" in the editor when
the label lives inside a hand-written block.

**Do.** Find where the editor resolves cross-references (search `src/` for
`kt-crossref` and for where figure and table numbers are assigned in
`layout.ts`). For each top-level `raw_latex` block, read `\label{...}`
inside a `figure`, `table` or `algorithm` environment and give it the next
number of that kind. A raw `figure` must also advance the figure counter,
or later figures are numbered one low. Other environments: leave as `??`.

**Check.** Tests for: a raw algorithm referenced before and after it; a raw
figure followed by a normal figure (the normal one is numbered 2).

## Task 4 (medium): pre-submission check

**Why.** The most useful single thing for someone handing in a thesis.

**Do.** A new pure module `src/core/submissionCheck.ts` exporting
`checkDocument(doc: Document, log: string): Issue[]` where
`Issue = { kind, message, blockIndex? }`. First version reports only:

1. references to a label that does not exist;
2. citations whose key is not in the bibliography;
3. figures and tables with a label that nothing refers to;
4. `Overfull \hbox` lines in the compile log wider than 5 pt;
5. `LaTeX Warning: Reference ... undefined` lines in the log.

Then one command that runs it and shows the list. Follow an existing
simple command and dialog for the wiring (look at how `compile_now` is
registered in `src/app/actions/compile.ts` and how the ribbon lists
commands in `src/ui/ribbonModel.ts`). Clicking an issue with a
`blockIndex` moves the caret there if that is easy; if not, leave it out
and say so.

**Check.** Unit tests for each of the five kinds on small documents built
with `src/core/model.ts` helpers.

**Do not** add image-resolution, font-embedding or PDF/A checks in this
task.

## Not for now

These need design decisions from the owner first. Do not start them:
shared-folder or live collaboration, Overleaf merge instead of overwrite,
a TeX-style line breaker, the web engine port, thesis setup wizard.

## What is known to be imperfect (do not "fix" in passing)

- Slides (beamer) and a journal's title block still show hand-written
  LaTeX as code: TeX builds them in one piece, so their position in the
  PDF cannot be told per block.
- The web version never shows LaTeX blocks as pictures: its engine writes
  no position file.
- Two-column documents with a table taller than a column run a sheet over.
- Callout boxes with 1.5 spacing and spaced paragraphs are about 9 px
  taller than printed.
- Nothing from v591 to v598 has been run inside the installed desktop app,
  only in its browser engine.

## Reporting

End each task with: what changed, the test and type-check results as
actually run, and anything skipped or left uncertain. Do not describe a
check you did not run.
