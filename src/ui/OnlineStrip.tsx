// The "try it online" notice: shown only in the browser build, where the
// PDF comes from SwiftLaTeX instead of the desktop app's tectonic.
import { useState } from 'react'
import { platform } from '../platform'
import { SHORT_NAME } from '../version'
import { t, useLanguage } from '../i18n'

export const DOWNLOAD_URL = 'https://khervetools.com/tools/khervetex'

export function OnlineStrip() {
  useLanguage()
  const [shown, setShown] = useState(() => platform().kind === 'browser')
  if (!shown) return null
  return (
    <div className='online-strip' role='note'>
      <span>
        {t("You are trying {0} online. Its PDF is made by SwiftLaTeX in your browser, not the desktop app's engine, so fonts, packages and layout may differ, and some documents may not compile. Files stay in this tab until you save them.", SHORT_NAME)}{' '}
        <a href={DOWNLOAD_URL} target='_blank' rel='noopener'>{t('Download {0}', SHORT_NAME)}</a> {t('for the real thing.')}
      </span>
      <button title={t('Hide')} aria-label={t('Hide')} onClick={() => setShown(false)}>{'×'}</button>
    </div>
  )
}
