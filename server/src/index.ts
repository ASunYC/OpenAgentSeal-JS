/**
 * OpenAgentSeal - TypeScript 版本的 Mini Agent
 * 主入口文件，导出所有核心功能
 */

// Agent 核心
export { Agent } from './agent'

// 工具
export { BaseTool } from './tools/base'
export { ReadFileTool, WriteFileTool, ListDirectoryTool, SearchFilesTool, CreateDirectoryTool } from './tools/file-tools'
export { BashTool } from './tools/bash-tool'
export { NoteTool } from './tools'
export { MCPLoader } from './tools/mcp-loader'
export { SkillLoader } from './tools/skill-loader'

// LLM
export { AnthropicClient } from './llm/anthropic-client'
export { OpenAIClient } from './llm/openai-client'
export { LLMWrapper } from './llm/llm-wrapper'

// 核心模块（Phase 1）
export * from './core'

// 思维链（Phase 2）
export * from './cot'

// 记忆系统（Phase 3）
export * from './memory'

// 工具类
export { Logger, logger } from './utils/logger'

// WebSocket
export {
  wsManager,
  setupAgentEventListeners,
  setupMemoryEventListeners,
  emitTaskProgress,
  emitTaskComplete,
  emitCoTStep,
  emitCoTComplete,
  emitLog
} from './websocket'
export type { WebSocketEvents } from './websocket'

// 类型定义（从 core 模块导出）
export type { AgentConfig, AgentStatus, AgentStatusInfo } from './core'

// 版本信息
export const VERSION = '0.2.0'
