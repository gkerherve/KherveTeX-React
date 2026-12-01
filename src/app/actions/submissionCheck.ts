// Review ▸ Check before submitting: the document as the page shows it,
// the last compile's log and the bibliography the editor knows, through
// core/submissionCheck.ts, the issues listed in a window.
import { TextSelection } from 'prosemirror-state'
import { checkDocument } from '../../core/submissionCheck.ts'
import { docFromPM } from '../../editor/convert.ts'
import { editor } from '../../editor/controller.ts'
import { submissionCheckDialog } from '../../ui/dialogs/SubmissionCheckDialog.tsx'
import { registerActions } from '../actions.ts'
import { appStore } from '../store.ts'
import { t } from '../../i18n/index.ts'

// The cursor to the start of the document's `index`-th block.
function goToBlock(index: number): void {
  const e = editor()
  if (!e) return
  const doc = e.view.state.doc
  if (index < 0 || index >= doc.childCount) return
  let pos = 0
  for (let k = 0; k < index; k++) pos += doc.child(k).nodeSize
  const tr = e.view.state.tr.setSelection(TextSelection.near(doc.resolve(Math.min(pos + 1, doc.content.size))))
  e.view.dispatch(tr.scrollIntoView())
  e.view.focus()
}

async function submissionCheck(): Promise<void> {
  const e = editor()
  if (!e) return
  // Built from the page itself, so a block's index is its place there.
  const doc = docFromPM(e.view.state.doc, e.meta)
  const { log, ok } = appStore().get().compile
  const keys = [...e.resolver().entries.keys()]
  const issues = checkDocument(doc, log, keys.length ? keys : undefined)
  const note = !log
    ? t('Not compiled yet: compile (Compile ▸ Compile PDF) and check again to include lines that run into the margin and the references LaTeX could not resolve.')
    : ok === false ? t('The last compile failed: the log may be incomplete.') : ''
  await submissionCheckDialog(issues, note, goToBlock)
}

registerActions({ submission_check: () => submissionCheck() })
