// Review ▸ Check before submitting: the issues core/submissionCheck.ts
// found, grouped by kind. A click on one that stands in a block puts the
// cursor there (the window stays open beside the document).
import type { Issue, IssueKind } from '../../core/submissionCheck'
import { openDialog } from './dialogHost'
import { N_, t } from '../../i18n'
import './editorDialogs.css'

const GROUPS: [IssueKind, string][] = [
  ['open-review', N_('Tracked changes and comments still open')],
  ['duplicate-label', N_('Labels used twice')],
  ['missing-label', N_('References to labels that do not exist')],
  ['undefined-reference', N_('References LaTeX reported undefined')],
  ['missing-citation', N_('Citations not in the bibliography')],
  ['unreferenced-float', N_('Figures and tables never referred to')],
  ['overfull', N_('Lines wider than the text (more than 5 pt)')],
]

export function submissionCheckDialog(issues: Issue[], note: string, go: (blockIndex: number) => void): Promise<null> {
  return openDialog<null>(close => (
    <div className='dlg dlg-ed dlg-subcheck' role='dialog' aria-label={t('Check before submitting')}
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close(null) } }}>
      <div className='dlg-title'>{t('Check before submitting')}</div>
      <div className='dlg-body sc-body'>
        {note && <p className='sc-note'>{t(note)}</p>}
        {!issues.length && <p className='sc-ok'>{t('Nothing found: every reference and citation resolves, every labelled figure and table is referred to, no line runs into the margin, and no tracked change or comment is left.')}</p>}
        {GROUPS.map(([kind, title]) => {
          const list = issues.filter(i => i.kind === kind)
          if (!list.length) return null
          return (
            <section key={kind} className='sc-group'>
              <div className='sc-head'>{t(title)} <span className='sc-count'>{list.length}</span></div>
              <ul>
                {list.map((i, k) => (
                  <li key={k}>
                    {i.blockIndex !== undefined
                      ? <button type='button' className='sc-item sc-go' title={t('Show it in the document')} onClick={() => go(i.blockIndex!)}>{i.message}</button>
                      : <span className='sc-item'>{i.message}</span>}
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
      <div className='dlg-buttons'>
        <button type='button' autoFocus onClick={() => close(null)}>{t('Close')}</button>
      </div>
    </div>
  ), { modeless: true })
}
