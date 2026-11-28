// Review ▸ Check before submitting: the issues core/submissionCheck.ts
// found, grouped by kind. A click on one that stands in a block puts the
// cursor there (the window stays open beside the document).
import type { Issue, IssueKind } from '../../core/submissionCheck'
import { openDialog } from './dialogHost'
import './editorDialogs.css'

const GROUPS: [IssueKind, string][] = [
  ['missing-label', 'References to labels that do not exist'],
  ['undefined-reference', 'References LaTeX reported undefined'],
  ['missing-citation', 'Citations not in the bibliography'],
  ['unreferenced-float', 'Figures and tables never referred to'],
  ['overfull', 'Lines wider than the text (more than 5 pt)'],
]

export function submissionCheckDialog(issues: Issue[], note: string, go: (blockIndex: number) => void): Promise<null> {
  return openDialog<null>(close => (
    <div className='dlg dlg-ed dlg-subcheck' role='dialog' aria-label='Check before submitting'
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close(null) } }}>
      <div className='dlg-title'>Check before submitting</div>
      <div className='dlg-body sc-body'>
        {note && <p className='sc-note'>{note}</p>}
        {!issues.length && <p className='sc-ok'>Nothing found: every reference and citation resolves, every labelled figure and table is referred to, and no line runs into the margin.</p>}
        {GROUPS.map(([kind, title]) => {
          const list = issues.filter(i => i.kind === kind)
          if (!list.length) return null
          return (
            <section key={kind} className='sc-group'>
              <div className='sc-head'>{title} <span className='sc-count'>{list.length}</span></div>
              <ul>
                {list.map((i, k) => (
                  <li key={k}>
                    {i.blockIndex !== undefined
                      ? <button type='button' className='sc-item sc-go' title='Show it in the document' onClick={() => go(i.blockIndex!)}>{i.message}</button>
                      : <span className='sc-item'>{i.message}</span>}
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
      <div className='dlg-buttons'>
        <button type='button' autoFocus onClick={() => close(null)}>Close</button>
      </div>
    </div>
  ), { modeless: true })
}
