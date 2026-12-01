// The dictionaries of src/i18n, each a chunk of its own loaded when that
// language is chosen (imported once, by main.tsx).
import { setLoader } from './index'

const LOCALES = import.meta.glob<{ default: Record<string, string> }>('./locales/*.json')

setLoader(async id => (await LOCALES[`./locales/${id}.json`]?.())?.default)
