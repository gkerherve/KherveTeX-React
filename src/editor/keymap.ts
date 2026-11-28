// Enter, Backspace, Delete and Tab as the Qt editor handles them
// (DocumentEditor._keep_styles_across_key, _theorem_key, _run_block_key,
// and QTextEdit's own list and table keys), and the editing shortcuts.
import { baseKeymap, chainCommands, deleteSelection, joinBackward, joinForward, newlineInCode,
  selectNodeBackward, selectNodeForward } from 'prosemirror-commands'
import { redo, undo } from 'prosemirror-history'
import { keymap } from 'prosemirror-keymap'
import { AllSelection, Plugin as PMPlugin, TextSelection, type EditorState, type Plugin, type Transaction } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { addRowAfter, goToNextCell, TableMap } from 'prosemirror-tables'
import { liftListItem, paragraphAfterCallout, type Command } from './commands.ts'
import { isCallout } from '../core/model.ts'
import { schema, STYLED_TEXT } from './schema.ts'

const N = schema.nodes

// Shift+Enter: a line break inside the block (U+2028 in Qt).
const lineBreak: Command = (state, dispatch) => {
  const $p = state.selection.$from
  if (!$p.parent.inlineContent || $p.parent.type === N.table_cell) return false
  if ($p.parent.type.spec.code) return newlineInCode(state, dispatch)
  if (dispatch) {
    dispatch(state.tr.replaceSelectionWith(N.line_sep.create(null, null, state.storedMarks || $p.marks()), false)
      .scrollIntoView())
  }
  return true
}

// _theorem_key: Enter starts the theorem's next paragraph; Enter on an
// empty one leaves the theorem.
const theoremEnter: Command = (state, dispatch) => {
  const $p = state.selection.$from
  const block = $p.parent
  if (block.type !== N.theorem || $p.depth !== 1) return false
  if (dispatch) {
    const tr = state.tr
    if (!block.textContent.trim() && !block.attrs.start && block.childCount === 0) {
      tr.setNodeMarkup($p.before(1), N.paragraph, { alignment: 'justify' })
    } else {
      tr.deleteSelection()
      const at = tr.selection.from
      tr.split(at, 1, [{ type: N.theorem, attrs: { kind: block.attrs.kind, title: block.attrs.title, start: false, color: block.attrs.color } }])
    }
    dispatch(tr.scrollIntoView())
  }
  return true
}

// _run_block_key, Enter: at the end of a heading Enter starts body text;
// inside one it splits it into two lines of the same style.
const styledEnter: Command = (state, dispatch) => {
  const sel = state.selection
  const $p = sel.$from
  const block = $p.parent
  if ($p.depth !== 1 || !STYLED_TEXT.has(block.type.name) || block.type === N.theorem) return false
  const atEnd = sel.empty && $p.parentOffset === block.content.size
  if (dispatch) {
    const tr = state.tr.deleteSelection()
    const at = tr.selection.from
    const marks = state.storedMarks || $p.marks()
    if (atEnd) {
      // Body text after it; a paragraph keeps its alignment, as Word does.
      const align = block.type === N.paragraph ? block.attrs.alignment : 'justify'
      tr.split(at, 1, [{ type: N.paragraph, attrs: { alignment: align, orig: null } }])
    } else {
      tr.split(at, 1, [{ type: block.type, attrs: { ...block.attrs, orig: null } }])
    }
    // The new line types in the caret's character format.
    if (marks.length) tr.setStoredMarks(marks)
    dispatch(tr.scrollIntoView())
  }
  return true
}

// QTextEdit: Enter in a list item makes the next item; on an empty item it
// ends the list.
const listEnter: Command = (state, dispatch) => {
  const $p = state.selection.$from
  if ($p.parent.type !== N.list_item) return false
  if ($p.parent.content.size === 0) return liftListItem(state, dispatch)
  if (dispatch) {
    const tr = state.tr.deleteSelection()
    tr.split(tr.selection.from, 1)
    dispatch(tr.scrollIntoView())
  }
  return true
}

// A table cell holds one line; Enter does nothing.
const cellEnter: Command = (state) => state.selection.$from.parent.type === N.table_cell

// QTextEdit: Backspace at the start of a list item takes it out of the list.
const listBackspace: Command = (state, dispatch) => {
  const sel = state.selection
  const $p = sel.$from
  if (!sel.empty || $p.parent.type !== N.list_item || $p.parentOffset !== 0) return false
  return liftListItem(state, dispatch)
}

// Joining never reaches into a table cell or out of one.
const cellEdge = (dir: -1 | 1): Command => (state) => {
  const sel = state.selection
  const $p = sel.$from
  if (!sel.empty || $p.parent.type !== N.table_cell) return false
  return dir < 0 ? $p.parentOffset === 0 : $p.parentOffset === $p.parent.content.size
}

// Tab in a table goes to the next cell, adding a row after the last.
const tableTab: Command = (state, dispatch) => {
  if (goToNextCell(1)(state, dispatch)) return true
  const $p = state.selection.$from
  let inCell = false
  for (let d = $p.depth; d > 0; d--) if ($p.node(d).type === N.table_cell) inCell = true
  if (!inCell) return false
  if (!dispatch) return true
  let next = state
  addRowAfter(state, tr => { next = state.apply(tr); dispatch(tr) })
  return goToNextCell(1)(next, dispatch)
}

// Anywhere else Tab types a tab, as QTextEdit accepts it.
const insertTab: Command = (state, dispatch) => {
  const $p = state.selection.$from
  if (!$p.parent.inlineContent) return false
  if (dispatch) dispatch(state.tr.insertText('\t').scrollIntoView())
  return true
}

// The whole document, as Edit ▸ Select All (a TextSelection from 0 to
// the end points outside any text and was cut down).
const selectAll: Command = (state, dispatch) => {
  if (dispatch) dispatch(state.tr.setSelection(new AllSelection(state.doc)))
  return true
}

// In a box, Cmd/Ctrl+Enter or Shift+Enter: out of it, into a new ordinary
// paragraph after it (Enter adds a paragraph inside the box).
const leaveCallout: Command = (state, dispatch) => {
  const $p = state.selection.$from
  if ($p.depth !== 1 || $p.parent.type !== N.theorem || !isCallout($p.parent.attrs.kind)) return false
  return paragraphAfterCallout(state, dispatch)
}

// The arrow keys in a table, cell by cell as in Word: Up and Down go to
// the row above or below (the caret kept across, where it can), Left and
// Right at the edge of a cell's text to the cell before or after it,
// wrapping round the rows; past the table's edge, to the text before or
// after it (an empty line made when there is none). prosemirror-tables'
// own arrows expect a cell to hold paragraphs, and with a cell holding its
// text they fell through to a gap cursor between two cells: the caret
// drifted along the row and the table jumped.
type Dir = 'up' | 'down' | 'left' | 'right'
const cellArrow = (dir: Dir) => (state: EditorState, dispatch?: (tr: Transaction) => void, view?: EditorView): boolean => {
  const sel = state.selection
  if (!view || !sel.empty) return false
  const $p = sel.$from
  if ($p.parent.type !== N.table_cell || $p.depth < 3) return false
  if (!view.endOfTextblock(dir)) return false
  const table = $p.node(-2)
  const tableStart = $p.start(-2)
  const tablePos = $p.before(-2)
  const map = TableMap.get(table)
  const rect = map.findCell($p.before() - tableStart)
  const at = (row: number, col: number) => (row >= 0 && row < map.height && col >= 0 && col < map.width ? map.map[row * map.width + col] : null)
  let target: number | null = null
  if (dir === 'down') target = at(rect.bottom, rect.left)
  else if (dir === 'up') target = at(rect.top - 1, rect.left)
  else if (dir === 'right') target = at(rect.top, rect.right) ?? at(rect.bottom, 0)
  else target = at(rect.top, rect.left - 1) ?? at(rect.top - 1, map.width - 1)
  if (!dispatch) return true
  if (target !== null) {
    const cellPos = tableStart + target
    const cell = state.doc.nodeAt(cellPos)!
    let pos = dir === 'left' || dir === 'up' ? cellPos + 1 + cell.content.size : cellPos + 1
    // Up and Down keep the caret's place across the line.
    if (dir === 'up' || dir === 'down') {
      const dom = view.nodeDOM(cellPos) as HTMLElement | null
      const x = view.coordsAtPos(sel.head).left
      if (dom) {
        const r = dom.getBoundingClientRect()
        const hit = view.posAtCoords({ left: Math.min(Math.max(x, r.left + 2), r.right - 2), top: dir === 'down' ? r.top + 4 : r.bottom - 4 })
        if (hit && hit.pos > cellPos && hit.pos < cellPos + cell.nodeSize) pos = hit.pos
      }
    }
    dispatch(state.tr.setSelection(TextSelection.create(state.doc, pos)).scrollIntoView())
    return true
  }
  // Out of the table: the text before or after it.
  const back = dir === 'up' || dir === 'left'
  const edge = back ? tablePos : tablePos + table.nodeSize
  const $e = state.doc.resolve(edge)
  const nb = back ? $e.nodeBefore : $e.nodeAfter
  if (nb && nb.isTextblock) {
    dispatch(state.tr.setSelection(TextSelection.create(state.doc, back ? edge - 1 : edge + 1)).scrollIntoView())
    return true
  }
  const tr = state.tr.insert(edge, N.paragraph.create({ alignment: 'justify' }))
  tr.setSelection(TextSelection.create(tr.doc, edge + 1))
  dispatch(tr.scrollIntoView())
  return true
}

// From the text just before or after a table, into it: Down onto its
// first row, Up onto its last (the cell under the caret), Right into its
// first cell, Left into its last.
const intoTable = (dir: Dir) => (state: EditorState, dispatch?: (tr: Transaction) => void, view?: EditorView): boolean => {
  const sel = state.selection
  if (!view || !sel.empty) return false
  const $p = sel.$from
  if ($p.depth !== 1 || !$p.parent.isTextblock || !view.endOfTextblock(dir)) return false
  const back = dir === 'up' || dir === 'left'
  const edge = back ? $p.before() : $p.after()
  const $e = state.doc.resolve(edge)
  const table = back ? $e.nodeBefore : $e.nodeAfter
  if (!table || table.type !== N.table) return false
  if (!dispatch) return true
  const tablePos = back ? edge - table.nodeSize : edge
  const map = TableMap.get(table)
  const row = back ? map.height - 1 : 0
  let col = dir === 'left' ? map.width - 1 : 0
  if (dir === 'up' || dir === 'down') {
    // The column under the caret.
    const x = view.coordsAtPos(sel.head).left
    for (let c = 0; c < map.width; c++) {
      const dom = view.nodeDOM(tablePos + 1 + map.map[row * map.width + c]) as HTMLElement | null
      const r = dom?.getBoundingClientRect()
      if (r && x >= r.left) col = c
    }
  }
  const cellPos = tablePos + 1 + map.map[row * map.width + col]
  const cell = state.doc.nodeAt(cellPos)!
  const pos = dir === 'left' || dir === 'up' ? cellPos + 1 + cell.content.size : cellPos + 1
  dispatch(state.tr.setSelection(TextSelection.create(state.doc, pos)).scrollIntoView())
  return true
}

export interface Shortcuts {
  // A ribbon command by id (bold, find, link...).
  run(id: string): boolean
}

export function keyCommands(sc: Shortcuts): Record<string, Command> {
  const cmd = (id: string): Command => (_s, dispatch) => { if (dispatch) return sc.run(id); return true }
  const keys: Record<string, Command> = {
    Enter: chainCommands(cellEnter, theoremEnter, listEnter, styledEnter, newlineInCode),
    'Shift-Enter': chainCommands(leaveCallout, lineBreak),
    'Mod-Enter': leaveCallout,
    Backspace: chainCommands(deleteSelection, cellEdge(-1), listBackspace, joinBackward, selectNodeBackward),
    Delete: chainCommands(deleteSelection, cellEdge(1), joinForward, selectNodeForward),
    Tab: chainCommands(tableTab, insertTab),
    ArrowUp: chainCommands(cellArrow('up'), intoTable('up')),
    ArrowDown: chainCommands(cellArrow('down'), intoTable('down')),
    ArrowLeft: chainCommands(cellArrow('left'), intoTable('left')),
    ArrowRight: chainCommands(cellArrow('right'), intoTable('right')),
    'Shift-Tab': goToNextCell(-1),
    'Mod-z': undo,
    'Mod-y': redo,
    'Mod-Shift-z': redo,
    'Mod-a': selectAll,
    'Mod-b': cmd('bold'),
    'Mod-i': cmd('italic'),
    'Mod-u': cmd('underline'),
    'Mod-m': cmd('math_inline'),
    'Mod-Shift-m': cmd('math_block'),
    'Mod-k': cmd('link'),
    'Mod-f': cmd('find'),
    'Mod-h': cmd('replace'),
    'Mod-Shift-h': cmd('highlight'),
    'Mod-Alt-m': cmd('comment'),
    'Mod-Shift-[': cmd('prev_comment'),
    'Mod-Shift-]': cmd('next_comment'),
    'Mod-Shift-g': cmd('symbol'),
    'Mod-Shift-e': cmd('equation_builder'),
    'Mod-Shift-r': cmd('chemistry'),
    'Mod-Shift-t': cmd('chemfig'),
    'Mod-Shift-f': cmd('flowchart'),
    'Mod-Alt-v': cmd('paste_special'),
  }
  return keys
}

// A gap cursor never stands inside a table (between two cells, or two
// rows): a click or a key that puts one there puts the caret in the
// nearest cell instead. Drawn there, it pushed the cells about.
function noGapInTable(): Plugin {
  return new PMPlugin({
    appendTransaction: (_trs, _old, state) => {
      const sel = state.selection
      if (sel.toJSON().type !== 'gapcursor') return null
      const $p = sel.$from
      let inTable = false
      for (let d = $p.depth; d >= 0; d--) if ($p.node(d).type === N.table || $p.node(d).type === N.table_row) inTable = true
      if (!inTable) return null
      return state.tr.setSelection(TextSelection.near($p, -1))
    },
  })
}

export function editorKeymaps(sc: Shortcuts): Plugin[] {
  return [keymap(keyCommands(sc)), keymap(baseKeymap), noGapInTable()]
}
