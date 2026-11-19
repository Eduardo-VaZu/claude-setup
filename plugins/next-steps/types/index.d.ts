/** One suggested next step: a button that submits `prompt`. */
export type Step = { key: string; label: string; prompt: string }

declare module 'claude-code' {
  interface PluginState {
    'next-steps': { steps: Shaped<Step[]> }
  }
}
