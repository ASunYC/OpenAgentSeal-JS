import OpenAI from 'openai';
import { BaseLLMClient } from './base';
import { Message, LLMResponse, StreamChunk, LLMConfig } from '../types';

/**
 * OpenAI API Client
 * Uses official openai library
 * Supports OpenAI, MiniMax, and other OpenAI-compatible APIs
 */
export class OpenAIClient extends BaseLLMClient {
  private client: OpenAI;

  constructor(config: LLMConfig) {
    super(config);
    this.client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.apiBase,
    });
  }

  /**
   * Send a message and get a response
   */
  async chat(messages: Message[], tools?: any[]): Promise<LLMResponse> {
    const formattedMessages: OpenAI.Chat.ChatCompletionMessageParam[] = messages.map(m => {
      if (m.role === 'tool') {
        return {
          role: 'tool',
          content: m.content,
          tool_call_id: m.tool_call_id || '',
        };
      }
      return {
        role: m.role as 'user' | 'assistant' | 'system',
        content: m.content,
      };
    });

    const response = await this.client.chat.completions.create({
      model: this.config.model,
      messages: formattedMessages,
      tools: tools?.map(t => ({
        type: 'function' as const,
        function: {
          name: t.name,
          description: t.description,
          parameters: t.parameters,
        },
      })),
      max_tokens: this.config.maxTokens,
      temperature: this.config.temperature,
    });

    const choice = response.choices[0];
    const message = choice.message;

    let content = message.content || '';
    let thinking: string | undefined;

    // Extract thinking from content
    const thinkingMatch = content.match(/<thinking>([\s\S]*?)<\/thinking>/);
    if (thinkingMatch) {
      thinking = thinkingMatch[1].trim();
      content = content.replace(/<thinking>[\s\S]*?<\/thinking>/, '').trim();
    }

    return {
      content,
      thinking,
      toolCalls: message.tool_calls?.map((call: any) => ({
        id: call.id,
        type: 'function',
        function: {
          name: call.function?.name || '',
          arguments: call.function?.arguments || '',
        },
      })),
      usage: response.usage ? {
        promptTokens: response.usage.prompt_tokens,
        completionTokens: response.usage.completion_tokens,
        totalTokens: response.usage.total_tokens,
      } : undefined,
    };
  }

  /**
   * Send a message and get a streaming response
   */
  async *streamChat(messages: Message[]): AsyncGenerator<StreamChunk> {
    const formattedMessages: OpenAI.Chat.ChatCompletionMessageParam[] = messages.map(m => {
      if (m.role === 'tool') {
        return {
          role: 'tool',
          content: m.content,
          tool_call_id: m.tool_call_id || '',
        };
      }
      return {
        role: m.role as 'user' | 'assistant' | 'system',
        content: m.content,
      };
    });

    const stream = await this.client.chat.completions.create({
      model: this.config.model,
      messages: formattedMessages,
      stream: true,
      max_tokens: this.config.maxTokens,
      temperature: this.config.temperature,
    });

    let contentBuffer = '';
    let thinkingBuffer = '';
    let isInThinking = false;

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta;

      if (delta?.content) {
        const content = delta.content;
        
        // Check for thinking tags
        if (content.includes('<thinking>')) {
          isInThinking = true;
          const beforeThinking = content.split('<thinking>')[0];
          if (beforeThinking) {
            contentBuffer += beforeThinking;
            yield { type: 'content', content: beforeThinking };
          }
          const afterThinking = content.split('<thinking>')[1];
          if (afterThinking) {
            thinkingBuffer += afterThinking;
            yield { type: 'thinking', content: afterThinking };
          }
        } else if (content.includes('</thinking>')) {
          isInThinking = false;
          const beforeEnd = content.split('</thinking>')[0];
          const afterEnd = content.split('</thinking>')[1];
          if (beforeEnd) {
            thinkingBuffer += beforeEnd;
            yield { type: 'thinking', content: beforeEnd };
          }
          if (afterEnd) {
            contentBuffer += afterEnd;
            yield { type: 'content', content: afterEnd };
          }
        } else if (isInThinking) {
          thinkingBuffer += content;
          yield { type: 'thinking', content };
        } else {
          contentBuffer += content;
          yield { type: 'content', content };
        }
      }

      if (delta?.tool_calls) {
        for (const toolCall of delta.tool_calls) {
          yield {
            type: 'tool_call',
            toolCall: {
              id: toolCall.id || `call_${Date.now()}`,
              type: 'function',
              function: {
                name: toolCall.function?.name || '',
                arguments: toolCall.function?.arguments || '',
              },
            },
          };
        }
      }
    }
  }
}
