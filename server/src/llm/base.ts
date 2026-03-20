import { Message, LLMConfig, LLMResponse, StreamChunk } from '../types';

/**
 * Base class for LLM clients
 */
export abstract class BaseLLMClient {
  protected config: LLMConfig;

  constructor(config: LLMConfig) {
    this.config = config;
  }

  /**
   * Send a message and get a response
   */
  abstract chat(messages: Message[], tools?: any[]): Promise<LLMResponse>;

  /**
   * Send a message and get a response with tools
   * Default implementation calls chat() with tools parameter
   */
  async chatWithTools(messages: Message[], tools: any[]): Promise<LLMResponse> {
    return this.chat(messages, tools);
  }

  /**
   * Send a message and get a streaming response
   */
  abstract streamChat(messages: Message[]): AsyncGenerator<StreamChunk>;

  /**
   * Get current configuration
   */
  getConfig(): LLMConfig {
    return { ...this.config };
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<LLMConfig>): void {
    this.config = { ...this.config, ...config };
  }
}
