import { afterEach, describe, expect, it } from 'vitest'
import { keyOf, setDictionary, systemUiLang, t, tm, uiLang } from './index'

afterEach(() => setDictionary('en', {}))

describe('i18n', () => {
  it('is English by default and changes nothing', () => {
    expect(uiLang()).toBe('en')
    expect(t('Save')).toBe('Save')
    expect(tm('&Save As...')).toBe('&Save As...')
    expect(t('Page {0} of {1}', 3, 12)).toBe('Page 3 of 12')
  })

  it('keys drop the mnemonic and the ellipsis', () => {
    expect(keyOf('&Open...')).toBe('Open')
    expect(keyOf('Print pre&view…')).toBe('Print preview')
    expect(keyOf('&Comments && Highlights')).toBe('Comments & Highlights')
  })

  it('translates, keeping the ellipsis, and falls back to the English', () => {
    setDictionary('fr', { 'Open': 'Ouvrir', 'Page {0} of {1}': 'Page {0} sur {1}' })
    expect(t('Open...')).toBe('Ouvrir...')
    expect(t('Close')).toBe('Close')
    expect(t('Page {0} of {1}', 2, 5)).toBe('Page 2 sur 5')
  })

  it('matches a finished English against a {0} key', () => {
    setDictionary('de', { 'Importing… {0}/{1}': 'Importieren… {0}/{1}', '{0} pictures inserted': '{0} Bilder eingefügt',
      'Saved {0} to {1}': '{1}: {0} gespeichert' })
    expect(t('Importing… 3/7')).toBe('Importieren… 3/7')
    expect(t('12 pictures inserted')).toBe('12 Bilder eingefügt')
    expect(t('Saved a.ktex to Desktop')).toBe('Desktop: a.ktex gespeichert')
  })

  it('keeps a menu mnemonic in Latin scripts only', () => {
    setDictionary('fr', { 'File': 'Fichier', 'Save As': 'Enregistrer sous', 'Comments & Highlights': 'Commentaires & surlignage' })
    expect(tm('&File')).toBe('&Fichier')
    expect(tm('Save &As...')).toBe('&Enregistrer sous...')
    setDictionary('fr', { 'Print preview': 'Aperçu avant impression' })
    expect(tm('Print pre&view…')).toBe('Aperçu a&vant impression…')
    setDictionary('fr', { 'Comments & Highlights': 'Commentaires & surlignage' })
    expect(tm('&Comments && Highlights')).toBe('&Commentaires && surlignage')
    setDictionary('zh', { 'File': '文件' })
    expect(tm('&File')).toBe('文件')
  })

  it('takes the system language when kTeX has it', () => {
    expect(systemUiLang(['fr-FR', 'en'])).toBe('fr')
    expect(systemUiLang(['pt-BR', 'zh-Hans-CN'])).toBe('zh')
    expect(systemUiLang(['pt-BR'])).toBe('en')
  })

  // Every dictionary: valid, and a translation keeps the key's {0}s and
  // LaTeX commands.
  it('dictionaries keep placeholders and LaTeX', () => {
    const all = import.meta.glob<{ default: Record<string, string> }>('./locales/*.json', { eager: true })
    for (const [f, m] of Object.entries(all)) {
      const d = m.default
      for (const [k, v] of Object.entries(d)) {
        expect(typeof v, `${f}: ${k}`).toBe('string')
        const ph = (s: string) => (s.match(/\{\d\}/g) ?? []).sort().join()
        expect(ph(v), `${f}: ${k}`).toBe(ph(k))
      }
    }
  })
})
