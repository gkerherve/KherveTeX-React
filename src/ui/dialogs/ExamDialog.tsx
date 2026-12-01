// An exam's Edit window (exam class): the questions with their marks,
// parts, model answers and answer box as fields - add, remove and reorder
// questions and parts with buttons, no LaTeX to write. Maths stays as
// $...$ in the text. The cover above the questions has its own small
// window: the instructions in their frame, the name line, the table of
// marks.
import { useState } from 'react'
import type { ExamCover, ExamPart, ExamQuestion } from '../../core/exam.ts'
import { openDialog } from './dialogHost'
import { t } from '../../i18n'
import './notebookDialog.css'

const move = <T,>(a: T[], i: number, d: -1 | 1): T[] => {
  const j = i + d
  if (j < 0 || j >= a.length) return a
  const n = [...a]
  ;[n[i], n[j]] = [n[j], n[i]]
  return n
}

export function examQuestionsDialog(questions: ExamQuestion[]): Promise<ExamQuestion[] | null> {
  return openDialog<ExamQuestion[]>(close => {
    function Dlg() {
      const [qs, setQs] = useState<ExamQuestion[]>(questions.map(q => ({ ...q, parts: q.parts.map(p => ({ ...p })) })))
      const setQ = (i: number, f: (q: ExamQuestion) => ExamQuestion) => setQs(a => a.map((q, k) => (k === i ? f(q) : q)))
      const setP = (i: number, j: number, f: (p: ExamPart) => ExamPart) => setQ(i, q => ({ ...q, parts: q.parts.map((p, k) => (k === j ? f(p) : p)) }))
      const mini = (label: string, on: () => void, tip: string, danger = false) =>
        <button type='button' className={'nb-mini' + (danger ? ' nb-danger' : '')} title={tip} onClick={on}>{label}</button>
      const num = (v: number, on: (n: number) => void, tip: string) =>
        <label className='ex-pts' title={tip}>{t('Marks')} <input type='number' min={0} step={1} value={v || ''} placeholder='0'
          onChange={e => on(Math.max(0, Number(e.target.value) || 0))} /></label>
      const total = qs.reduce((a, q) => a + q.points + q.parts.reduce((b, p) => b + p.points, 0), 0)
      return (
        <form className='dlg nb-dlg ex-dlg' role='dialog' aria-label={t('Exam questions')}
          onSubmit={e => { e.preventDefault(); close(qs) }}
          onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close(null) } }}>
          <div className='dlg-title'>{t('Exam questions')}</div>
          <div className='dlg-body nb-body'>
            <small className='of-help'>{t('Write maths between dollar signs: $v^2/2g$. Model answers print only with the class option answers. A question with parts usually takes its marks from its parts.')}</small>
            {qs.map((q, i) => (
              <section key={i} className='nb-sec'>
                <div className='nb-sec-head'>
                  <span className='nb-kind'>{t('Question {0}', i + 1)}</span>
                  {num(q.points, n => setQ(i, x => ({ ...x, points: n })), t('Marks for the question itself (0: none shown)'))}
                  {mini('↑', () => setQs(a => move(a, i, -1)), t('Move the question up'))}
                  {mini('↓', () => setQs(a => move(a, i, 1)), t('Move the question down'))}
                  {mini('×', () => setQs(a => a.filter((_, k) => k !== i)), t('Remove the question'), true)}
                </div>
                <textarea rows={2} value={q.text} placeholder={t('The question')} aria-label={t('Question {0}', i + 1)}
                  onChange={e => setQ(i, x => ({ ...x, text: e.target.value }))} />
                {q.parts.map((p, j) => (
                  <div key={j} className='nb-block'>
                    <div className='nb-block-bar'>
                      <span className='nb-kind'>{t('Part ({0})', String.fromCharCode(97 + j))}</span>
                      {num(p.points, n => setP(i, j, x => ({ ...x, points: n })), t('Marks for this part'))}
                      {mini('↑', () => setQ(i, x => ({ ...x, parts: move(x.parts, j, -1) })), t('Move the part up'))}
                      {mini('↓', () => setQ(i, x => ({ ...x, parts: move(x.parts, j, 1) })), t('Move the part down'))}
                      {mini('×', () => setQ(i, x => ({ ...x, parts: x.parts.filter((_, k) => k !== j) })), t('Remove the part'), true)}
                    </div>
                    <textarea rows={2} value={p.text} placeholder={t('The part')} aria-label={t('Question {0} part {1}', i + 1, String.fromCharCode(97 + j))}
                      onChange={e => setP(i, j, x => ({ ...x, text: e.target.value }))} />
                    <textarea rows={1} value={p.solution} placeholder={t('Model answer (optional)')} className='ex-sol'
                      onChange={e => setP(i, j, x => ({ ...x, solution: e.target.value }))} />
                  </div>
                ))}
                <div className='nb-row'>
                  {mini(`+ ${t('Add part')}`, () => setQ(i, x => ({ ...x, parts: [...x.parts, { points: 0, text: '', solution: '' }] })), t('Add a part (a), (b)... to this question'))}
                </div>
                <textarea rows={1} value={q.solution} placeholder={q.parts.length ? t('Model answer for the whole question (optional)') : t('Model answer (optional)')}
                  className='ex-sol' onChange={e => setQ(i, x => ({ ...x, solution: e.target.value }))} />
                <label className='ex-box' title={t('An empty framed box under the question for the answer, e.g. 5em or 4cm')}>
                  {t('Answer box height')} <input value={q.box} placeholder={t('none')} onChange={e => setQ(i, x => ({ ...x, box: e.target.value }))} />
                </label>
              </section>
            ))}
            <button type='button' className='nb-add-sec'
              onClick={() => setQs(a => [...a, { points: 0, text: '', parts: [], solution: '', box: '' }])}>+ {t('Add question')}</button>
          </div>
          <div className='dlg-buttons'>
            <span className='ex-total'>{qs.length === 1 ? t('1 question') : t('{0} questions', qs.length)}, {total === 1 ? t('1 mark') : t('{0} marks', total)}</span>
            <button type='submit'>{t('OK')}</button>
            <button type='button' onClick={() => close(null)}>{t('Cancel')}</button>
          </div>
        </form>
      )
    }
    return <Dlg />
  })
}

export function examCoverDialog(cover: ExamCover): Promise<ExamCover | null> {
  return openDialog<ExamCover>(close => {
    function Dlg() {
      const [c, setC] = useState<ExamCover>({ ...cover })
      return (
        <form className='dlg nb-dlg ex-dlg' role='dialog' aria-label={t('Exam cover')}
          onSubmit={e => { e.preventDefault(); close(c) }}
          onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close(null) } }}>
          <div className='dlg-title'>{t('Exam cover')}</div>
          <div className='dlg-body nb-body'>
            <div className='of-fields'>
              <label className='of-field of-wide'>
                <span>{t('Instructions (in a frame; empty: none)')}</span>
                <textarea rows={3} value={c.note} onChange={e => setC(o => ({ ...o, note: e.target.value }))} />
              </label>
              <label className='of-field'>
                <span><input type='checkbox' checked={c.double} onChange={e => setC(o => ({ ...o, double: e.target.checked }))} /> {t('Double frame')}</span>
              </label>
              <label className='of-field'>
                <span>{t('Line to fill in (empty: none)')}</span>
                <input value={c.name} placeholder={t('Name')} onChange={e => setC(o => ({ ...o, name: e.target.value }))} />
              </label>
              <label className='of-field of-wide'>
                <span><input type='checkbox' checked={c.grades} onChange={e => setC(o => ({ ...o, grades: e.target.checked }))} /> {t('Table of marks (question, points, score)')}</span>
              </label>
            </div>
          </div>
          <div className='dlg-buttons'>
            <button type='submit'>{t('OK')}</button>
            <button type='button' onClick={() => close(null)}>{t('Cancel')}</button>
          </div>
        </form>
      )
    }
    return <Dlg />
  })
}
