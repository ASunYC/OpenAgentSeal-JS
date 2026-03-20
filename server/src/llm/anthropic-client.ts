/**
 * Anthropic API Client
 * Uses official @anthropic-ai/sdk library
 */

import Anthropic from '@anthropic-ai/sdk';
import { BaseLLMClient } from './base';
import { LLMConfig, LLMResponse, StreamChunk, Message, ToolCall } from '../types';

export class AnthropicClient extends BaseLLMClient {
  private client: Anthropic;

  constructor(config: LLMConfig) {
    super(config);
    // 检测是否在浏览器环境
    const isBrowser = typeof (globalThis as any).window !== 'undefined';
    this.client = new Anthropic({
      apiKey: config.apiKey,
      baseURL: isBrowser ? '/anthropic' : (config.apiBase || 'https://api.anthropic.com'),
      dangerouslyAllowBrowser: true,
    });
  }

  async chat(messages: Message[]): Promise<LLMResponse> {
    const response = await this.client.messages.create({
      model: this.config.model,
      messages: this.formatMessages(messages),
      max_tokens: this.config.maxTokens || 4096,
      temperature: this.config.temperature ?? 0.7,
    });

    let content = '';
    let thinking: string | undefined;

    for (const block of response.content) {
      if (block.type === 'text') {
        content += block.text;
      } else if (block.type === 'thinking') {
        // Handle native thinking block type from Anthropic API
        thinking = block.thinking || '';
      }
    }

    return {
      content,
      thinking,
      usage: response.usage ? {
        promptTokens: response.usage.input_tokens,
        completionTokens: response.usage.output_tokens,
        totalTokens: response.usage.input_tokens + response.usage.output_tokens,
      } : undefined,
    };
  }

  async *streamChat(messages: Message[]): AsyncGenerator<StreamChunk> {
    const stream = await this.client.messages.create({
      model: this.config.model,
      messages: this.formatMessages(messages),
      max_tokens: this.config.maxTokens || 4096,
      temperature: this.config.temperature ?? 0.7,
      stream: true,
    });

    for await (const event of stream) {
      if (event.type === 'content_block_delta') {
        const delta = event.delta;
        
        // Handle native thinking block type from Anthropic API
        if (delta.type === 'thinking_delta' && delta.thinking) {
          yield { type: 'thinking', content: delta.thinking };
        }
        // Handle text content
        else if (delta.type === 'text_delta') {
          yield { type: 'content', content: delta.text };
        }
      }
    }
  }

  async chatWithTools(messages: Message[], tools: any[]): Promise<LLMResponse> {
    // Format tools for Anthropic API
    const formattedTools = tools.map(tool => ({
      name: tool.name,
      description: tool.description || '',
      input_schema: tool.parameters || { type: 'object', properties: {} },
    }));

    console.log('[AnthropicClient] Calling chatWithTools with tools:', formattedTools.map(t => t.name));

    const response = await this.client.messages.create({
      model: this.config.model,
      messages: this.formatMessages(messages),
      max_tokens: this.config.maxTokens || 4096,
      temperature: this.config.temperature ?? 0.7,
      tools: formattedTools,
    });

    // Debug: Log raw response content
    console.log('[AnthropicClient] Raw response content blocks:', response.content.length);
    for (let i = 0; i < response.content.length; i++) {
      const block = response.content[i];
      console.log(`[AnthropicClient] Block ${i} type:`, block.type);
      if (block.type === 'text') {
        console.log(`[AnthropicClient] Block ${i} (text):`, block.text.substring(0, 200));
      } else if (block.type === 'thinking') {
        console.log(`[AnthropicClient] Block ${i} (thinking):`, block.thinking?.substring(0, 200));
      } else if (block.type === 'tool_use') {
        console.log(`[AnthropicClient] Block ${i} (tool_use):`, block.name);
      } else {
        console.log(`[AnthropicClient] Block ${i} (unknown type):`, JSON.stringify(block, null, 2));
      }
    }

    let content = '';
    let thinking: string | undefined;
    const toolCalls: ToolCall[] = [];

    for (const block of response.content) {
      if (block.type === 'text') {
        const text = block.text;
        content += text;
      } else if (block.type === 'thinking') {
        // Handle native thinking block type from Anthropic API
        thinking = block.thinking || '';
        console.log('[AnthropicClient] Found thinking block, length:', thinking.length);
      } else if (block.type === 'tool_use') {
        toolCalls.push({
          id: block.id,
          type: 'function',
          function: {
            name: block.name,
            arguments: JSON.stringify(block.input),
          },
        });
      }
    }

    console.log('[AnthropicClient] Combined content before extraction:', content.substring(0, 300));

    // If content is empty but we have thinking, use thinking as content too
    // This ensures there's always some response content, while still preserving thinking for display
    if (!content && thinking) {
      content = thinking;
      console.log('[AnthropicClient] Using thinking as content');
    }

    console.log('[AnthropicClient] chatWithTools response:', {
      contentLength: content.length,
      thinkingLength: thinking?.length,
      toolCallsCount: toolCalls.length
    });

    return {
      content,
      thinking,
      toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
      usage: response.usage ? {
        promptTokens: response.usage.input_tokens,
        completionTokens: response.usage.output_tokens,
        totalTokens: response.usage.input_tokens + response.usage.output_tokens,
      } : undefined,
    };
  }

  private formatMessages(messages: Message[]): Anthropic.MessageParam[] {
    return messages.map(msg => {
      if (msg.role === 'tool') {
        return {
          role: 'user',
          content: [{
            type: 'tool_result',
            tool_use_id: msg.tool_call_id || '',
            content: msg.content,
          }],
        };
      }
      return {
        role: msg.role as 'user' | 'assistant',
        content: msg.content,
      };
    });
  }
}
