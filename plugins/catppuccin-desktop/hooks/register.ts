import type { Register, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'
import { CATPPUCCIN } from './palette.js'

// Catppuccin for the desktop app: Latte in light mode, Mocha in dark mode,
// following the app's own light/dark setting.
const { theme, problems } = makeColors(CATPPUCCIN)
const LOOK: ThemeSetArgs = { colors: theme }

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))
    if (unpainted !== undefined) $.ui.toast(unpainted)

    const set = await $.theme.set(LOOK)
    if (!set.isDrawn && e.surface === 'desktop') $.ui.status(set.reason)

    return next(e)
  })
}
