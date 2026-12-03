import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { FileEntry } from '../types'

const PANE = 'session-files'
const TITLE = 'Files'

// Change the tag when FileEntry's fields change: it declines what an earlier
// version stored, which outlives a reload.
const files = atom({ plugin: 'session-files', key: 'files' } as const, [], { shape: 'files-1' })
const cwd = atom({ plugin: 'session-files', key: 'cwd' } as const, '')

const slash = (p: string) => p.replace(/\\/g, '/')

function relative(path: string, root: string): string {
  const base = slash(root).replace(/\/+$/, '')
  if (base && path.toLowerCase().startsWith(base.toLowerCase() + '/')) return path.slice(base.length + 1)
  return path
}

function marker(f: FileEntry): string {
  if (f.isNew) return f.edits > 1 ? `✨ ✏️ ${f.edits - 1}` : '✨'
  if (f.edits > 0) return `✏️ ${f.edits}`
  return '👁'
}

function ok(ran: { deny?: string; isError?: boolean }): boolean {
  return ran.deny === undefined && ran.isError !== true
}

// Opened once per load, on the first file the session touches.
let isOpen = false

async function open($: EngineInterface): Promise<void> {
  isOpen = true
  await $.ui.open({ id: PANE, title: TITLE })
}

async function touch($: EngineInterface, rawPath: string, kind: 'read' | 'edit' | 'create'): Promise<void> {
  const path = slash(rawPath)
  await update($, files, list => {
    const found = list.find(f => f.path === path)
    const entry: FileEntry = found ? { ...found } : { path, reads: 0, edits: 0, isNew: false }
    if (kind === 'read') entry.reads += 1
    else entry.edits += 1
    if (kind === 'create' && !found) entry.isNew = true
    return [...list.filter(f => f.path !== path), entry].slice(-300)
  })
  if (!isOpen) void open($)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await update($, cwd, () => e.cwd)
    await $.command.register({
      name: 'files',
      description: 'Show the files Claude read, edited or created in this session',
    })
    return next(e)
  })

  on('command.run', { command: 'files' }, async $ => {
    await open($)
    return { text: 'Files pane opened.' }
  })

  on('tool.call', { tool: 'Read' }, async ($, e, next) => {
    const ran = await next(e)
    if (ok(ran)) await touch($, e.file_path, 'read')
    return ran
  }).catch(($, e, next) => next(e)) // an observer: its failure never blocks the tool

  on('tool.call', { tool: 'Edit' }, async ($, e, next) => {
    const ran = await next(e)
    if (ok(ran)) await touch($, e.file_path, 'edit')
    return ran
  }).catch(($, e, next) => next(e)) // an observer: its failure never blocks the tool

  on('tool.call', { tool: 'NotebookEdit' }, async ($, e, next) => {
    const ran = await next(e)
    if (ok(ran)) await touch($, e.notebook_path, 'edit')
    return ran
  }).catch(($, e, next) => next(e)) // an observer: its failure never blocks the tool

  on('tool.call', { tool: 'Write' }, async ($, e, next) => {
    let existed = true
    try {
      existed = await $.fs.exists(e.file_path)
    } catch {
      /* unknown: count it as an edit */
    }
    const ran = await next(e)
    if (ok(ran)) await touch($, e.file_path, existed ? 'edit' : 'create')
    return ran
  }).catch(($, e, next) => next(e)) // an observer: its failure never blocks the tool

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const list = await read($, files)
    const root = await read($, cwd)

    if (list.length === 0) {
      return (
        <Box flexDirection="column">
          <Text dimColor>No files in this session yet.</Text>
        </Box>
      )
    }

    // Group by folder, relative to the session's directory.
    const groups = new Map<string, { name: string; file: FileEntry }[]>()
    for (const file of list) {
      const rel = relative(file.path, root)
      const cut = rel.lastIndexOf('/')
      const dir = cut === -1 ? '' : rel.slice(0, cut + 1)
      const name = cut === -1 ? rel : rel.slice(cut + 1)
      if (!groups.has(dir)) groups.set(dir, [])
      groups.get(dir)!.push({ name, file })
    }
    const dirs = [...groups.keys()].sort((a, b) => (a === '' ? -1 : b === '' ? 1 : a.localeCompare(b)))

    const lines: { key: string; text: string; isDir: boolean; isDim: boolean }[] = []
    for (const dir of dirs) {
      if (dir) lines.push({ key: `d:${dir}`, text: `📁 ${dir}`, isDir: true, isDim: false })
      const items = groups.get(dir)!.sort((a, b) => a.name.localeCompare(b.name))
      for (const { name, file } of items) {
        lines.push({
          key: `f:${file.path}`,
          text: `${dir ? '   ' : ''}${name}  ${marker(file)}`,
          isDir: false,
          isDim: file.edits === 0 && !file.isNew,
        })
      }
    }

    const reads = list.filter(f => f.edits === 0 && !f.isNew).length
    const edited = list.filter(f => f.edits > 0 && !f.isNew).length
    const created = list.filter(f => f.isNew).length
    const room = Math.max(1, (e.viewport?.rows ?? 24) - 3)
    const shown = lines.slice(0, room)

    return (
      <Box flexDirection="column">
        {shown.map(line => (
          <Text bold={line.isDir} dimColor={line.isDim}>
            {line.text}
          </Text>
        ))}
        {lines.length > shown.length && <Text dimColor>… {lines.length - shown.length} more</Text>}
        <Text dimColor>
          {reads} read · {edited} edited · {created} new
        </Text>
      </Box>
    )
  })
}
