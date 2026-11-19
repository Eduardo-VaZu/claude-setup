/** One file Claude touched this session. */
export type FileEntry = {
  /** Absolute path, forward slashes. */
  path: string
  /** Successful Read calls on it. */
  reads: number
  /** Successful Edit / Write / NotebookEdit calls on it. */
  edits: number
  /** True when a Write created it (it did not exist before). */
  isNew: boolean
}

declare module 'claude-code' {
  interface PluginState {
    'session-files': { files: Shaped<FileEntry[]>; cwd: string }
  }
}
