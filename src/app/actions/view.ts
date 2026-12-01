import { registerActions } from '../actions'
import { isCommandChecked, setCommandChecked } from '../../ui/commands'
import { appStore, type LayoutMode } from '../store'

const layout = (mode: LayoutMode) => () => {
  const visual = mode === 'visual' || mode === 'page'
  appStore().set({ layout: mode, autoCompile: !visual })
}

registerActions({
  view_formatted: () => appStore().set({ tab: 'visual' }),
  view_continuous: () => appStore().set({ tab: 'continuous' }),
  view_latex: () => appStore().set({ tab: 'code' }),
  view_console: () => appStore().set({ tab: 'console' }),
  page_visual: () => appStore().set({ tab: 'visual' }),
  page_continuous: () => appStore().set({ tab: 'continuous' }),
  page_code: () => appStore().set({ tab: 'code' }),
  page_console: () => appStore().set({ tab: 'console' }),
  visual_only: layout('visual'),
  side_by_side: layout('side'),
  pdf_window: layout('window'),
})

// The Visual / Code / Console buttons show the page in front, however it
// was chosen (a button, the View menu, Ctrl+1/2/6).
if (typeof window !== 'undefined') {
  setTimeout(() => {
    const sync = () => {
      const tab = appStore().get().tab
      for (const t of ['visual', 'continuous', 'code', 'console']) {
        if (isCommandChecked(`page_${t}`) !== (tab === t)) setCommandChecked(`page_${t}`, tab === t)
      }
    }
    appStore().subscribe(sync)
    sync()
  }, 0)
}
