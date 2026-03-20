import { BaseTool } from './base'
import { ToolResult } from '../types'

/**
 * Tool for executing bash commands
 * Note: This tool is only available in Node.js environment
 */
export class BashTool extends BaseTool {
  name = 'bash'
  description = 'Execute a bash command. Use this when you need to run shell commands.'
  parameters = {
    type: 'object',
    properties: {
      command: {
        type: 'string',
        description: 'The bash command to execute'
      },
      timeout: {
        type: 'number',
        description: 'Timeout in milliseconds (default: 60000)'
      }
    },
    required: ['command']
  }

  async execute(args: { command: string; timeout?: number }): Promise<ToolResult> {
    // Check if running in browser environment
    if (typeof (globalThis as any).window !== 'undefined') {
      return this.error('Bash tool is not available in browser environment. Please use the API endpoint instead.')
    }

    try {
      // Dynamic import for Node.js environment
      const { exec } = await import('child_process')
      const { promisify } = await import('util')
      const execAsync = promisify(exec)
      
      const timeout = args.timeout || 60000
      const { stdout, stderr } = await execAsync(args.command, { timeout })
      
      const output = stdout || stderr
      return this.success(output || 'Command executed successfully')
    } catch (error: any) {
      return this.error(`Command failed: ${error.message}`)
    }
  }
}
