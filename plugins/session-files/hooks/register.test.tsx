import { expect, test } from 'claude-code/testing'

const PANE = {
  plugin: 'session-files',
  component: 'Pane',
  requestId: 'session-files',
  props: {
    title: 'Archivos',
    isFocused: false,
    bodyColumns: 40,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 20 },
    view: {},
  },
} as const

test('the pane groups read, edited and created files by folder', async ($, on) => {
  on('command.register', () => ({ value: { command: 'archivos' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('fs.exists', () => ({ value: false }))
  on('tool.call', () => ({ result: {} }))

  await $.session.start({ cwd: 'C:\\proj', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Read', file_path: 'C:\\proj\\src\\auth.ts' })
  await $.tool.call({ tool: 'Edit', file_path: 'C:\\proj\\src\\auth.ts', old_string: 'a', new_string: 'b' })
  await $.tool.call({ tool: 'Read', file_path: 'C:\\proj\\package.json' })
  await $.tool.call({ tool: 'Write', file_path: 'C:\\proj\\tests\\auth.test.ts', content: 'x' })

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /📁 src\// }))?.text).toBe('📁 src/')
    expect((await ui.find({ type: 'Text', text: /auth\.ts/ }))?.text).toBe('   auth.ts  ✏️ 1')
    expect((await ui.find({ type: 'Text', text: /auth\.test\.ts/ }))?.text).toBe('   auth.test.ts  ✨')
    expect((await ui.find({ type: 'Text', text: /package\.json/ }))?.text).toBe('package.json  👁')
    expect((await ui.find({ type: 'Text', text: /leídos/ }))?.text).toBe('1 leídos · 1 editados · 1 nuevos')
    await ui.unmount()
  }
})

test('a failed call is not counted', async ($, on) => {
  on('command.register', () => ({ value: { command: 'archivos' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('tool.call', () => ({ result: {}, isError: true }))

  await $.session.start({ cwd: '/proj', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Read', file_path: '/proj/missing.ts' })

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text' }))?.text).toBe('Todavía no hay archivos en esta sesión.')
  await ui.unmount()
})
