// References ▸ Abbreviation and List of abbreviations (acro;
// core/abbreviations.ts): the list kept in the document's preamble, an
// abbreviation put in the text as \ac{key}, the list as \printacronyms.
import { declareLine, parseAcronyms, printLatex, PRINT_RE, useLatex } from '../../core/abbreviations'
import { docNames } from '../../core/languages'
import * as M from '../../core/model'
import { editor } from '../../editor/controller'
import { askAbbreviation } from '../../ui/dialogs/AbbreviationDialog'
import { registerActions } from '../actions'
import { editorApi } from '../editorApi'
import { appStore } from '../store'

const DECLARE_LINE = /^\s*\\DeclareAcronym\s*\{[^{}]+\}\s*\{.*\}\s*$/

async function abbreviation(): Promise<void> {
  const e = editor()
  if (!e) return
  const selected = editorApi()?.selection().selectedText ?? ''
  const r = await askAbbreviation(parseAcronyms(e.meta.preamble_extras || ''), selected)
  if (!r) return
  // The declarations written again in place of the old ones, in order.
  const kept = (e.meta.preamble_extras || '').split('\n').filter(l => !DECLARE_LINE.test(l))
  const extras = [...kept, ...r.list.map(declareLine)].join('\n').replace(/^\n+|\n+$/g, '')
  if (extras !== (e.meta.preamble_extras || '')) e.setMeta({ ...e.meta, preamble_extras: extras })
  if (r.insert) {
    editorApi()?.insertInline(M.inlineRaw(useLatex(r.insert)))
    editorApi()?.focus()
  }
}

function abbreviationList(): void {
  const e = editor()
  if (!e) return
  let has = false
  e.view.state.doc.forEach(n => { if (n.type.name === 'raw_latex' && PRINT_RE.test(n.textContent)) has = true })
  if (has) { appStore().set({ status: 'The document already has its list of abbreviations.' }); return }
  editorApi()?.insertBlock(M.rawLatex(printLatex(docNames(e.meta).abbreviations)))
  if (!parseAcronyms(e.meta.preamble_extras || '').length) {
    appStore().set({ status: 'List of abbreviations added: it lists those used in the text (References ▸ Abbreviation).' })
  }
}

registerActions({
  abbreviation: () => abbreviation(),
  abbreviation_list: () => abbreviationList(),
})
