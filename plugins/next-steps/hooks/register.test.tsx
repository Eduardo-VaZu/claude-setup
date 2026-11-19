import { expect, test } from 'claude-code/testing'

const BAND = {
  plugin: 'next-steps',
  component: 'AbovePrompt',
  props: { hasSurvey: false },
} as const

const TURN = { answer: 'listo', durationMs: 1000, isAborted: false, turnId: 't1', reason: 'answer' } as const

test('after code edits in a git repo it offers tests, diff and commit', async ($, on) => {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('fs.exists', () => ({ value: true }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('tool.call', () => ({ result: {} }))
  on('turn.complete', () => ({ text: '' }))

  await $.session.start({ cwd: '/proj', surface: 'desktop', isInteractive: true })
  await $.prompt.submit({ text: 'fix the login' })
  await $.tool.call({ tool: 'Edit', file_path: '/proj/src/auth.ts', old_string: 'a', new_string: 'b' })
  await $.turn.complete(TURN as never)

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect((await ui.find({ type: 'Button', key: 'tests' }))?.text).toBe('Run the tests')
    expect((await ui.find({ type: 'Button', key: 'diff' }))?.text).toBe('View the diff')
    expect((await ui.find({ type: 'Button', key: 'commit' }))?.text).toBe('Commit')
    await ui.unmount()
  }
})

test('a failed shell command comes first; outside git there is no diff or commit', async ($, on) => {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('fs.exists', () => ({ value: false }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('tool.call', (_, e) => (e.tool === 'Bash' ? { result: {}, isError: true } : { result: {} }))
  on('turn.complete', () => ({ text: '' }))

  await $.session.start({ cwd: '/proj', surface: 'desktop', isInteractive: true })
  await $.prompt.submit({ text: 'run the build' })
  await $.tool.call({ tool: 'Bash', command: 'npm run build' })
  await $.tool.call({ tool: 'Edit', file_path: '/proj/src/a.ts', old_string: 'a', new_string: 'b' })
  await $.turn.complete(TURN as never)

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Button', key: 'error' }))?.text).toBe('Explain the error')
  expect((await ui.find({ type: 'Button', key: 'tests' }))?.text).toBe('Run the tests')
  expect(await ui.find({ type: 'Button', key: 'commit' })).toBeUndefined()
  await ui.unmount()
})

test('a failed shell command followed by one that works offers no error', async ($, on) => {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('fs.exists', () => ({ value: true }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('tool.call', (_, e) => (e.tool === 'Bash' && e.command === 'npm test' ? { result: {}, isError: true } : { result: {} }))
  on('turn.complete', () => ({ text: '' }))

  await $.session.start({ cwd: '/proj', surface: 'desktop', isInteractive: true })
  await $.prompt.submit({ text: 'fix the tests' })
  await $.tool.call({ tool: 'Bash', command: 'npm test' })
  await $.tool.call({ tool: 'Edit', file_path: '/proj/src/a.ts', old_string: 'a', new_string: 'b' })
  await $.tool.call({ tool: 'Bash', command: 'npm run build' })
  await $.turn.complete(TURN as never)

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', key: 'error' })).toBeUndefined()
  expect((await ui.find({ type: 'Button', key: 'tests' }))?.text).toBe('Run the tests')
  await ui.unmount()
})

test('a turn that only read files shows no band', async ($, on) => {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('fs.exists', () => ({ value: true }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('tool.call', () => ({ result: {} }))
  on('turn.complete', () => ({ text: '' }))
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

  await $.session.start({ cwd: '/proj', surface: 'desktop', isInteractive: true })
  await $.prompt.submit({ text: 'what does auth.ts do' })
  await $.tool.call({ tool: 'Read', file_path: '/proj/src/auth.ts' })
  await $.turn.complete(TURN as never)

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', key: 'tests' })).toBeUndefined()
  expect((await ui.find({ type: 'Text', text: /engine/ }))?.text).toBe('engine')
  await ui.unmount()
})
