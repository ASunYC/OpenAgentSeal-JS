// Message types
export interface Message {
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  thinking?: string;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
  name?: string;
}

// Tool call
export interface ToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

// Tool result
export interface ToolResult {
  success: boolean;
  content?: string;
  data?: any;
  error?: string;
}

// Tool interface
export interface Tool {
  name: string;
  description: string;
  parameters: object;
  execute: (args: any) => Promise<ToolResult>;
}

// LLM config
export interface LLMConfig {
  provider?: 'anthropic' | 'openai' | 'minimax';
  apiKey: string;
  apiBase: string;
  model: string;
  maxTokens?: number;
  temperature?: number;
}

// Stream chunk
export interface StreamChunk {
  type: 'thinking' | 'content' | 'tool_call';
  content?: string;
  toolCall?: ToolCall;
}

// LLM response
export interface LLMResponse {
  content: string;
  thinking?: string;
  toolCalls?: ToolCall[];
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

// Agent config
export interface AgentConfig {
  provider?: string;
  apiKey: string;
  baseUrl?: string;
  apiBase?: string;
  model: string;
  temperature?: number;
  maxTokens?: number;
  maxSteps?: number;
  systemPrompt?: string;
  workspaceDir?: string;
  useCoT?: boolean;  // Chain of Thought mode
}

// Agent step
export interface AgentStep {
  step: number;
  input: string;
  thinking: string;
  toolCalls: ToolCall[];
  toolResults: ToolResult[];
  response: string;
  error?: string;
}

// Agent response
export interface AgentResponse {
  steps: AgentStep[];
  finalResponse: string;
  totalSteps: number;
}

// Chat types
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  thinking?: string;
  timestamp: number;
  isStreaming?: boolean;
}

export interface ChatSession {
  id: string;
  messages: ChatMessage[];
  model: string;
  createdAt: number;
  updatedAt: number;
}

// Model types
export interface ModelInfo {
  id: string;
  name: string;
  provider: string;
  description?: string;
  maxTokens?: number;
  supportsThinking?: boolean;
}

// Event types
export type AgentEventType = 
  | 'message'
  | 'thinking'
  | 'tool_call'
  | 'tool_result'
  | 'step_complete'
  | 'complete'
  | 'error';

export interface AgentEvent {
  type: AgentEventType;
  data: any;
}
