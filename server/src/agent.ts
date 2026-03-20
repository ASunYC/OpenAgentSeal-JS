import { Message, ToolCall, ToolResult, AgentConfig, AgentStep, AgentResponse } from './types';
import { BaseTool } from './tools/base';
import { ReadFileTool, WriteFileTool, ListDirectoryTool } from './tools/file-tools';
import { BashTool } from './tools/bash-tool';
import { NoteTool } from './tools/note-tool';
import { MCPLoader, MCPTool } from './tools/mcp-loader';
import { BaseLLMClient } from './llm/base';
import { AnthropicClient } from './llm/anthropic-client';
import { OpenAIClient } from './llm/openai-client';
import { LLMWrapper } from './llm/llm-wrapper';
import * as path from 'path';

/**
 * Agent class - Core agent implementation
 * Based on mini_agent/agent.py
 */
export class Agent {
  private config: AgentConfig;
  private tools: Map<string, BaseTool> = new Map();
  private llmClient: BaseLLMClient;
  private llmWrapper: LLMWrapper;
  private messages: Message[] = [];
  private maxSteps: number = 50;
  private currentStep: number = 0;
  private thinkingContent: string = '';
  private mcpLoader: MCPLoader;
  private workspaceDir: string;

  constructor(config: AgentConfig) {
    this.config = config;
    this.maxSteps = config.maxSteps || 50;
    this.workspaceDir = config.workspaceDir || './workspace';

    // Initialize LLM client based on provider
    this.llmClient = this.createLLMClient(config);
    this.llmWrapper = new LLMWrapper(this.llmClient);

    // Initialize MCP loader
    this.mcpLoader = new MCPLoader();

    // Register default tools
    this.registerDefaultTools();

    // Initialize system prompt if provided
    console.log('\n========== Agent 构造函数配置 ==========')
    console.log('[Agent] Constructor - systemPrompt length:', config.systemPrompt?.length);
    console.log('[Agent] Constructor - systemPrompt:', config.systemPrompt);
    console.log('[Agent] Provider:', config.provider);
    console.log('[Agent] Model:', config.model);
    console.log('========================================\n')
    
    if (config.systemPrompt) {
      // Inject workspace information if not already present
      let systemPrompt = config.systemPrompt;
      if (!systemPrompt.includes('Current Workspace')) {
        const workspaceInfo = `\n\n## Current Workspace\nYou are currently working in: \`${path.resolve(this.workspaceDir)}\`\nAll relative paths will be resolved relative to this directory.`;
        systemPrompt = systemPrompt + workspaceInfo;
      }

      console.log('[Agent] Adding system message with length:', systemPrompt.length);
      console.log('[Agent] Final system message sent to LLM:', systemPrompt);
      // Add system message to history
      this.messages.unshift({
        role: 'system',
        content: systemPrompt,
      });
    } else {
      console.log('[Agent] No system prompt provided, using default');
    }
  }

  /**
   * Create LLM client based on provider
   */
  private createLLMClient(config: AgentConfig): BaseLLMClient {
    const provider = config.provider || 'anthropic';
    const llmConfig = {
      apiKey: config.apiKey,
      apiBase: config.apiBase || config.baseUrl || '',
      model: config.model,
      temperature: config.temperature,
      maxTokens: config.maxTokens,
    };

    switch (provider) {
      case 'anthropic':
      case 'minimax':
        // MiniMax uses Anthropic-compatible API
        return new AnthropicClient(llmConfig);
      case 'openai':
        return new OpenAIClient(llmConfig);
      default:
        throw new Error(`Unknown provider: ${provider}`);
    }
  }

  /**
   * Register default tools
   */
  private registerDefaultTools(): void {
    const tools: BaseTool[] = [
      new ReadFileTool(),
      new WriteFileTool(),
      new ListDirectoryTool(),
      new BashTool(),
      new NoteTool(this.workspaceDir),
    ];

    for (const tool of tools) {
      this.tools.set(tool.name, tool);
    }
  }

  /**
   * Load MCP tools from config file
   */
  async loadMCPTools(configPath?: string): Promise<void> {
    const mcpConfigPath = configPath || './mcp-config.json';

    try {
      await this.mcpLoader.loadFromConfig(mcpConfigPath);
      const mcpTools = await this.mcpLoader.getTools();

      for (const tool of mcpTools) {
        this.tools.set(tool.name, tool);
        console.log(`[Agent] Registered MCP tool: ${tool.name}`);
      }
    } catch (error) {
      console.warn('[Agent] Failed to load MCP tools:', error);
    }
  }

  /**
   * Register a single MCP tool
   */
  registerMCPTool(config: { name: string; command: string; args?: string[]; env?: Record<string, string> }): void {
    const tool = new MCPTool(config);
    this.tools.set(tool.name, tool);
    console.log(`[Agent] Registered MCP tool: ${tool.name}`);
  }

  /**
   * Register a tool
   */
  registerTool(tool: BaseTool): void {
    this.tools.set(tool.name, tool);
  }

  /**
   * Get all registered tools
   */
  getTools(): BaseTool[] {
    return Array.from(this.tools.values());
  }

  /**
   * Get tool by name
   */
  getTool(name: string): BaseTool | undefined {
    return this.tools.get(name);
  }

  /**
   * Set system prompt
   */
  setSystemPrompt(prompt: string): void {
    // Remove existing system message
    this.messages = this.messages.filter(m => m.role !== 'system');

    // Add new system message
    this.messages.unshift({
      role: 'system',
      content: prompt,
    });
  }

  /**
   * Get current provider
   */
  getProvider(): string {
    return this.config.provider || 'anthropic';
  }

  /**
   * Get current model
   */
  getModel(): string {
    return this.config.model;
  }

  /**
   * Switch provider
   */
  switchProvider(provider: string, model?: string): void {
    this.config.provider = provider;
    if (model) {
      this.config.model = model;
    }

    // Recreate LLM client
    this.llmClient = this.createLLMClient(this.config);
    this.llmWrapper = new LLMWrapper(this.llmClient);
  }

  /**
   * Execute tool call
   */
  private async executeToolCall(toolCall: ToolCall): Promise<ToolResult> {
    const toolName = toolCall.function?.name;
    const toolArgs = toolCall.function?.arguments;

    const tool = this.tools.get(toolName);

    if (!tool) {
      return {
        success: false,
        error: `Tool not found: ${toolName}`,
      };
    }

    try {
      const result = await tool.execute(toolArgs);
      return {
        success: true,
        data: result,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Run agent with user input - Main execution loop
   * Based on Python Agent.run() method
   */
  async run(userInput: string): Promise<AgentResponse> {
    // Add user message
    this.messages.push({
      role: 'user',
      content: userInput,
    });

    const steps: AgentStep[] = [];
    let step = 0;

    while (step < this.maxSteps) {
      const stepData: AgentStep = {
        step: step,
        input: step === 0 ? userInput : 'Continue',
        thinking: '',
        toolCalls: [],
        toolResults: [],
        response: '',
      };

      try {
        // Get tool list for LLM call
        const toolList = this.getTools();

        // Convert tools to format expected by LLM
        const tools = toolList.map(tool => ({
          name: tool.name,
          description: tool.description,
          parameters: tool.parameters,
        }));

        // Call LLM with tools
        const response = await this.llmWrapper.chat(this.messages, tools);

        // Add assistant message
        const assistantMsg: Message = {
          role: 'assistant',
          content: response.content,
          thinking: response.thinking,
          tool_calls: response.toolCalls,
        };
        this.messages.push(assistantMsg);

        // Process thinking content
        if (response.thinking) {
          stepData.thinking = response.thinking;
          this.thinkingContent += response.thinking + '\n';
        }

        // Print assistant response
        if (response.content) {
          stepData.response = response.content;
        }

        // Check if task is complete (no tool calls)
        if (!response.toolCalls || response.toolCalls.length === 0) {
          steps.push(stepData);
          return {
            steps,
            finalResponse: response.content,
            totalSteps: steps.length,
          };
        }

        // Execute tool calls
        stepData.toolCalls = response.toolCalls;

        for (const toolCall of response.toolCalls) {
          const result = await this.executeToolCall(toolCall);
          stepData.toolResults.push(result);

          // Add tool result message
          const toolMsg: Message = {
            role: 'tool',
            content: result.success ? JSON.stringify(result.data) : `Error: ${result.error}`,
            tool_call_id: toolCall.id,
            name: toolCall.function?.name,
          };
          this.messages.push(toolMsg);
        }

        steps.push(stepData);
        step++;

      } catch (error) {
        stepData.error = error instanceof Error ? error.message : String(error);
        steps.push(stepData);
        return {
          steps,
          finalResponse: `Error: ${stepData.error}`,
          totalSteps: steps.length,
        };
      }
    }

    // Max steps reached
    const errorMsg = `Task couldn't be completed after ${this.maxSteps} steps.`;
    return {
      steps,
      finalResponse: errorMsg,
      totalSteps: steps.length,
    };
  }

  /**
   * Simple chat - send message and get response
   * Uses run() internally for full step iteration and tool execution
   */
  async chat(input: string, onChunk?: (chunk: string) => void): Promise<string> {
    if (onChunk) {
      // For streaming, we need a different approach
      // For now, just run and return the result
      // TODO: Implement proper streaming with tool execution
      const result = await this.run(input);
      return result.finalResponse;
    } else {
      const result = await this.run(input);
      return result.finalResponse;
    }
  }

  /**
   * Stream chat - get streaming response with tool execution
   * This is a simplified version that yields content as it comes
   */
  async *streamChat(input: string): AsyncGenerator<{ type: 'thinking' | 'content' | 'tool_call' | 'tool_result'; content: string; toolCall?: ToolCall; toolResult?: ToolResult }> {
    // Add user message
    this.messages.push({
      role: 'user',
      content: input,
    });

    let step = 0;
    const useCoT = this.config.useCoT ?? false;  // Get CoT mode from config

    while (step < this.maxSteps) {
      try {
        // Get tool list for LLM call
        const toolList = this.getTools();

        // Convert tools to format expected by LLM
        const tools = toolList.map(tool => ({
          name: tool.name,
          description: tool.description,
          parameters: tool.parameters,
        }));

        // For streaming, we need to collect the full response first
        // because we need to parse tool calls
        const response = await this.llmWrapper.chat(this.messages, tools);

        // Yield thinking content - always output thinking if LLM provides it
        // CoT mode controls whether we explicitly prompt for thinking, not whether we show it
        if (response.thinking) {
          yield { type: 'thinking', content: response.thinking };
          this.thinkingContent += response.thinking + '\n';
        }

        // Yield content
        if (response.content) {
          yield { type: 'content', content: response.content };
        }

        // Add assistant message
        const assistantMsg: Message = {
          role: 'assistant',
          content: response.content,
          thinking: response.thinking,
          tool_calls: response.toolCalls,
        };
        this.messages.push(assistantMsg);

        // Check if task is complete (no tool calls)
        if (!response.toolCalls || response.toolCalls.length === 0) {
          return;
        }

        // Execute tool calls and yield results
        for (const toolCall of response.toolCalls) {
          yield { type: 'tool_call', content: `Calling tool: ${toolCall.function?.name}`, toolCall };

          const result = await this.executeToolCall(toolCall);

          yield {
            type: 'tool_result',
            content: result.success ? JSON.stringify(result.data) : `Error: ${result.error}`,
            toolCall,
            toolResult: result
          };

          // Add tool result message
          const toolMsg: Message = {
            role: 'tool',
            content: result.success ? JSON.stringify(result.data) : `Error: ${result.error}`,
            tool_call_id: toolCall.id,
            name: toolCall.function?.name,
          };
          this.messages.push(toolMsg);
        }

        step++;

      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        yield { type: 'content', content: `Error: ${errorMsg}` };
        return;
      }
    }

    // Max steps reached
    yield { type: 'content', content: `Task couldn't be completed after ${this.maxSteps} steps.` };
  }

  /**
   * Get conversation history
   */
  getMessages(): Message[] {
    return [...this.messages];
  }

  /**
   * Clear conversation history
   */
  clearHistory(): void {
    const systemMessage = this.messages.find(m => m.role === 'system');
    this.messages = systemMessage ? [systemMessage] : [];
    this.currentStep = 0;
    this.thinkingContent = '';
  }

  /**
   * Get thinking content
   */
  getThinkingContent(): string {
    return this.thinkingContent;
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<AgentConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get configuration
   */
  getConfig(): AgentConfig {
    return { ...this.config };
  }
}
