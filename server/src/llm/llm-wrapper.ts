import { BaseLLMClient } from './base';
import { Message, StreamChunk, LLMResponse } from '../types';

/**
 * LLM client factory and wrapper
 * Provides unified interface for different LLM providers
 */
export class LLMWrapper {
  private client: BaseLLMClient;

  constructor(client: BaseLLMClient) {
    this.client = client;
  }

  /**
   * Send a message and get a response
   */
  async chat(messages: Message[], tools?: any[]): Promise<LLMResponse> {
    if (tools && tools.length > 0) {
      // Use chatWithTools when tools are provided
      return this.client.chatWithTools(messages, tools);
    }
    return this.client.chat(messages);
  }

  /**
   * Send a message and get a streaming response
   */
  async *streamChat(messages: Message[], tools?: any[]): AsyncGenerator<StreamChunk> {
    yield* this.client.streamChat(messages);
  }

  /**
   * Check if the client supports streaming
   */
  supportsStreaming(): boolean {
    return true;
  }

  /**
   * Get model information
   */
  getModelInfo(): { model: string; provider: string } {
    const config = this.client.getConfig();
    const apiBase = config.apiBase.toLowerCase();

    let provider = 'unknown';
    if (apiBase.includes('anthropic')) {
      provider = 'anthropic';
    } else if (apiBase.includes('openai')) {
      provider = 'openai';
    } else if (apiBase.includes('minimax')) {
      provider = 'minimax';
    }

    return {
      model: config.model,
      provider,
    };
  }
}
