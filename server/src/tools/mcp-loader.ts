import { BaseTool } from './base'
import { ToolResult } from '../types'

export interface MCPConfig {
  name: string
  command: string
  args?: string[]
  env?: Record<string, string>
}

export interface MCPToolDefinition {
  name: string
  description: string
  parameters: {
    type: string
    properties: Record<string, any>
    required?: string[]
  }
}

/**
 * MCP 工具加载器
 */
export class MCPLoader {
  private configs: MCPConfig[] = []
  private tools: Map<string, MCPTool> = new Map()

  /**
   * 从配置加载 MCP 服务器
   */
  async loadFromConfig(configPath: string): Promise<void> {
    try {
      // 在服务器环境中，从文件读取配置
      const fs = require('fs')
      if (fs.existsSync(configPath)) {
        const config = fs.readFileSync(configPath, 'utf-8')
        const parsed = JSON.parse(config)
        this.configs = parsed.mcpServers || []
      }
    } catch (error) {
      console.warn('Failed to load MCP config:', error)
    }
  }

  /**
   * 添加 MCP 配置
   */
  addConfig(config: MCPConfig): void {
    this.configs.push(config)
  }

  /**
   * 获取所有 MCP 工具
   */
  async getTools(): Promise<MCPTool[]> {
    const tools: MCPTool[] = []
    
    for (const config of this.configs) {
      try {
        const tool = new MCPTool(config)
        this.tools.set(config.name, tool)
        tools.push(tool)
      } catch (error) {
        console.error(`Failed to load MCP tool ${config.name}:`, error)
      }
    }
    
    return tools
  }

  /**
   * 获取特定工具
   */
  getTool(name: string): MCPTool | undefined {
    return this.tools.get(name)
  }

  /**
   * 列出所有可用的 MCP 工具
   */
  listTools(): string[] {
    return Array.from(this.tools.keys())
  }
}

/**
 * MCP 工具实现
 */
export class MCPTool extends BaseTool {
  name: string
  description: string
  parameters: {
    type: string
    properties: Record<string, any>
    required: string[]
  }
  private config: MCPConfig

  constructor(config: MCPConfig) {
    super()
    this.name = config.name
    this.description = `MCP tool: ${config.name}`
    this.parameters = {
      type: 'object',
      properties: {
        operation: {
          type: 'string',
          description: 'Operation to perform'
        },
        params: {
          type: 'object',
          description: 'Operation parameters'
        }
      },
      required: ['operation']
    }
    this.config = config
  }

  /**
   * 执行 MCP 工具
   * 注意：在浏览器环境中，MCP 工具需要通过后端 API 执行
   */
  async execute(args: { operation: string; params?: any }): Promise<ToolResult> {
    try {
      // 在浏览器环境中，我们需要通过 API 调用后端来执行 MCP 工具
      const response = await fetch('/api/mcp/execute', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          tool: this.config.name,
          operation: args.operation,
          params: args.params
        })
      })

      if (!response.ok) {
        throw new Error(`MCP execution failed: ${response.statusText}`)
      }

      const result = await response.json()
      
      return {
        success: true,
        content: JSON.stringify(result, null, 2)
      }
    } catch (error) {
      return {
        success: false,
        content: '',
        error: error instanceof Error ? error.message : 'MCP execution failed'
      }
    }
  }

  /**
   * 获取工具定义
   */
  getDefinition(): MCPToolDefinition {
    return {
      name: this.name,
      description: this.description,
      parameters: this.parameters
    }
  }
}

export default MCPLoader
