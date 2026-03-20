// Message types
export interface Message {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: number
  isStreaming?: boolean
  thinkingSteps?: ThinkingStep[]
}

// Model types
export type ModelProvider = 'anthropic' | 'openai' | 'minimax'

export interface ModelConfig {
  provider: ModelProvider
  model: string
  apiKey: string
  apiBase: string
}

export interface ModelOption {
  id: string
  name: string
  provider: ModelProvider
  description: string
}

// Thinking process types
export interface ThinkingStep {
  id: string
  type: 'thinking' | 'tool_call' | 'tool_result' | 'observation'
  content: string
  timestamp: number
  toolName?: string
  toolInput?: Record<string, unknown>
  toolOutput?: string
}

// Tool types
export interface Tool {
  name: string
  description: string
  parameters: Record<string, unknown>
}

export interface ToolCall {
  name: string
  arguments: Record<string, unknown>
}

// Agent types
export interface AgentConfig {
  maxSteps: number
  temperature: number
  maxTokens: number
}

export interface StreamChunk {
  type: 'content' | 'thinking' | 'tool_call' | 'tool_result' | 'done'
  content?: string
  thinkingStep?: ThinkingStep
}
