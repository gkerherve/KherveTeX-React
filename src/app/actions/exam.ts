// An exam's Edit windows (exam class): a double-click on the drawn
// questions opens them as fields (questions, marks, parts, model answers,
// answer boxes); on the cover, its instructions, name line and table of
// marks. A block that is not in kTeX's own form opens as LaTeX.
import { TextSelection } from 'prosemirror-state'
import { parseExamCover, parseQuestions, isQuestionsBlock } from '../../core/exam.ts'
import { examCoverLatex, examQuestionsLatex } from '../../core/serializer.ts'
import { editor } from '../../editor/controller.ts'
import { rawLookHooks } from '../../editor/rawLook.ts'
import { examCoverDialog, examQuestionsDialog } from '../../ui/dialogs/ExamDialog.tsx'
import { registerActions } from '../actions.ts'

// The block's text replaced (one step: Undo puts it back).
function replaceBlock(pos: number, text: string): void {
  const e = editor()
  if (!e) return
  const st = e.view.state
  const node = st.doc.nodeAt(pos)
  if (!node || node.type.name !== 'raw_latex') return
  if (node.textContent === text) return
  // Nothing left (a cover with every part turned off): the block goes.
  if (!text) e.view.dispatch(st.tr.delete(pos, pos + node.nodeSize))
  else e.view.dispatch(st.tr.replaceWith(pos + 1, pos + node.nodeSize - 1, st.schema.text(text)))
}

async function editExamBlock(pos: number): Promise<void> {
  const e = editor()
  if (!e) return
  const node = e.view.state.doc.nodeAt(pos)
  if (!node || node.type.name !== 'raw_latex') return
  const text = node.textContent
  if (isQuestionsBlock(text)) {
    const r = await examQuestionsDialog(parseQuestions(text) ?? [])
    if (r) replaceBlock(pos, r.length ? examQuestionsLatex(r) : '')
  } else {
    const cover = parseExamCover(text)
    if (cover) {
      const r = await examCoverDialog(cover)
      if (r) replaceBlock(pos, examCoverLatex(r))
    } else {
      // Not kTeX's own cover: its LaTeX, the caret in it.
      const st = e.view.state
      e.view.dispatch(st.tr.setSelection(TextSelection.near(st.doc.resolve(pos + 1))))
    }
  }
  e.view.focus()
}

// The exam block selected, or the first questions block.
function examTarget(): number {
  const e = editor()
  if (!e) return -1
  const st = e.view.state
  const sel = st.selection
  const n = st.doc.nodeAt(sel.from)
  if (n?.type.name === 'raw_latex' && (isQuestionsBlock(n.textContent) || parseExamCover(n.textContent))) return sel.from
  let at = -1
  st.doc.forEach((b, p) => { if (at < 0 && b.type.name === 'raw_latex' && isQuestionsBlock(b.textContent)) at = p })
  return at
}

rawLookHooks.exam = pos => { void editExamBlock(pos) }
registerActions({
  exam_edit: async () => {
    const pos = examTarget()
    if (pos >= 0) await editExamBlock(pos)
  },
})
