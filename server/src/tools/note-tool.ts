import { BaseTool } from './base'
import { ToolResult } from '../types'

import * as fs from 'fs'
import * as path from 'path'

/**
 * Tool for managing session notes - persistent memory across sessions
 * Server environment: uses file system
 */
export class NoteTool extends BaseTool {
  name = 'note'
  description = `Manage session notes for persistent memory. Use this to store important information that should be remembered across sessions.

Available commands:
- read: Read all notes
- write: Write a new note (requires content)
- delete: Delete a note by index (requires index)
- clear: Clear all notes`
  parameters = {
    type: 'object',
    properties: {
      command: {
        type: 'string',
        enum: ['read', 'write', 'delete', 'clear'],
        description: 'The command to execute'
      },
      content: {
        type: 'string',
        description: 'Content for write command'
      },
      index: {
        type: 'number',
        description: 'Note index for delete command'
      }
    },
    required: ['command']
  }

  private notesFile: string

  constructor(workspaceDir: string = './workspace') {
    super()
    this.notesFile = path.join(workspaceDir, '.agent_memory.json')
  }

  private ensureNotesFile(): void {
    const dir = path.dirname(this.notesFile)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    if (!fs.existsSync(this.notesFile)) {
      fs.writeFileSync(this.notesFile, JSON.stringify([], null, 2))
    }
  }

  private readNotes(): string[] {
    try {
      const content = fs.readFileSync(this.notesFile, 'utf-8')
      return JSON.parse(content)
    } catch {
      return []
    }
  }

  private writeNotes(notes: string[]): void {
    try {
      fs.writeFileSync(this.notesFile, JSON.stringify(notes, null, 2))
    } catch (e) {
      console.error('Failed to save notes to file:', e)
    }
  }

  async execute(args: { 
    command: string; 
    content?: string; 
    index?: number 
  }): Promise<ToolResult> {
    const notes = this.readNotes()

    switch (args.command) {
      case 'read':
        if (notes.length === 0) {
          return this.success('No notes found.')
        }
        const formatted = notes.map((note, i) => `${i + 1}. ${note}`).join('\n')
        return this.success(`Session Notes:\n${formatted}`)

      case 'write':
        if (!args.content) {
          return this.error('Content is required for write command')
        }
        notes.push(args.content)
        this.writeNotes(notes)
        return this.success(`Note added. Total notes: ${notes.length}`)

      case 'delete':
        if (args.index === undefined || args.index < 0 || args.index >= notes.length) {
          return this.error(`Invalid index. Valid range: 0-${notes.length - 1}`)
        }
        const deleted = notes.splice(args.index, 1)[0]
        this.writeNotes(notes)
        return this.success(`Deleted note: ${deleted}`)

      case 'clear':
        this.writeNotes([])
        return this.success('All notes cleared.')

      default:
        return this.error(`Unknown command: ${args.command}`)
    }
  }
}
