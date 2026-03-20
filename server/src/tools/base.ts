import { Tool, ToolResult } from '../types';

/**
 * Base class for all tools
 */
export abstract class BaseTool implements Tool {
  abstract name: string;
  abstract description: string;
  abstract parameters: object;

  abstract execute(args: any): Promise<ToolResult>;

  /**
   * Get the tool schema for LLM function calling
   */
  getSchema(): object {
    return {
      type: 'function',
      function: {
        name: this.name,
        description: this.description,
        parameters: this.parameters,
      },
    };
  }

  protected success(content: string): ToolResult {
    return {
      success: true,
      content
    };
  }

  protected error(message: string): ToolResult {
    return {
      success: false,
      content: message,
      error: message
    };
  }
}
