import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Step } from '../types'

// Fixed rules over what the turn did; nothing here calls a model.
const steps = atom({ plugin: 'next-steps', key: 'steps' } as const, [], { shape: 'steps-1' })

const EDIT_TOOLS = new Set(['Edit', 'Write', 'NotebookEdit'])
const SHELL_TOOLS = new Set(['Bash', 'PowerShell'])
const TEST_FILE = /(^|\/)(tests?|__tests__|spec)\/|\.(test|spec)\.[a-z0-9]+$|_test\.(go|py)$|(^|\/)test_[^/]+\.py$/i
const CODE_FILE = /\.(js|jsx|mjs|cjs|ts|tsx|py|go|rs|rb|java|kt|cs|php|swift|c|cc|cpp|h|hpp|vue|svelte)$/i

const STEP = {
  error: { key: 'error', label: 'Explain the error', prompt: 'Explain the last error and how to fix it.' },
  tests: { key: 'tests', label: 'Run the tests', prompt: 'Run the tests related to what you changed and tell me if anything fails.' },
  diff: { key: 'diff', label: 'View the diff', prompt: 'Summarize the git diff of the changes you made this turn.' },
  commit: { key: 'commit', label: 'Commit', prompt: 'Commit these changes with a clear message.' },
} satisfies Record<string, Step>

type ToolInput = { tool: string; file_path?: string; notebook_path?: string }

// What the current turn did; module state, reset at each prompt.
let isGit = false
let edits = 0
let codeEdits = 0
let testEdits = 0
let hasFailed = false

function reset(): void {
  edits = 0
  codeEdits = 0
  testEdits = 0
  hasFailed = false
}

async function clear($: EngineInterface): Promise<void> {
  await update($, steps, () => [])
}

async function choose($: EngineInterface, step: Step): Promise<void> {
  await clear($)
  await $.prompt.submit({ text: step.prompt })
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    // A repo at the session's directory or up to three folders above it.
    const root = e.cwd.replace(/\\/g, '/').replace(/\/+$/, '')
    const parts = root.split('/')
    isGit = false
    for (let up = 0; up <= 3 && parts.length - up > 0; up++) {
      try {
        if (await $.fs.exists(`${parts.slice(0, parts.length - up).join('/')}/.git`)) {
          isGit = true
          break
        }
      } catch {
        /* unreadable: keep looking */
      }
    }
    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    reset()
    await clear($)
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    const ran = await next(e)
    const input = e as unknown as ToolInput
    const isOk = ran.deny === undefined && ran.isError !== true

    // The last shell result counts: a failure fixed by a later command (or a grep with no match) is no error to explain.
    if (SHELL_TOOLS.has(input.tool) && ran.deny === undefined) hasFailed = ran.isError === true
    if (EDIT_TOOLS.has(input.tool) && isOk) {
      const path = (input.file_path ?? input.notebook_path ?? '').replace(/\\/g, '/')
      edits += 1
      if (TEST_FILE.test(path)) testEdits += 1
      else if (CODE_FILE.test(path)) codeEdits += 1
    }
    return ran
  })

  on('turn.complete', async ($, e, next) => {
    // Only the main loop's answered turns; a subagent's end or an interruption suggests nothing.
    if (e.agentId === undefined && e.reason === 'answer') {
      const list: Step[] = []
      if (hasFailed) list.push(STEP.error)
      if (testEdits > 0 || codeEdits > 0) list.push(STEP.tests)
      if (edits > 0 && isGit) list.push(STEP.diff, STEP.commit)
      await update($, steps, () => list.slice(0, 3))
    }
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const list = await read($, steps)
    if (e.props.hasSurvey || list.length === 0) return next(e)

    const { Box, Button, Text } = $.ui.resolve(e)
    return (
      <Box>
        <Text dimColor>Next: </Text>
        {list.map((step, i) => (
          <Button
            key={step.key}
            label={step.label}
            hotkey={String(i + 1)}
            variant={i === 0 ? 'primary' : undefined}
            onPress={() => choose($, step)}
          />
        ))}
        <Button key="hide" label="✕" plain dimColor onPress={() => clear($)} />
      </Box>
    )
  })
}
