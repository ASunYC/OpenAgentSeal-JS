import { BaseTool } from './base';
import { ToolResult } from '../types';

// Check if running in Node.js environment
const isNode = typeof process !== 'undefined' && process.versions?.node;

/**
 * Tool for reading files
 */
export class ReadFileTool extends BaseTool {
  name = 'read_file';
  description = 'Read the contents of a file at the specified path. Use this when you need to examine the contents of an existing file.';
  parameters = {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: 'The absolute path to the file to read'
      }
    },
    required: ['path']
  };

  async execute(args: { path: string }): Promise<ToolResult> {
    if (!isNode) {
      return this.error('File tools are not available in browser environment. Please use the API endpoint instead.');
    }

    try {
      const fs = await import('fs/promises');
      const content = await fs.readFile(args.path, 'utf-8');
      return this.success(content);
    } catch (error: any) {
      return {
        success: false,
        content: `Failed to read file: ${error.message}`,
        error: error.message
      };
    }
  }
}

/**
 * Tool for writing files
 */
export class WriteFileTool extends BaseTool {
  name = 'write_file';
  description = 'Write content to a file at the specified path. Use this when you need to create a new file or overwrite an existing file.';
  parameters = {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: 'The absolute path to the file to write'
      },
      content: {
        type: 'string',
        description: 'The content to write to the file'
      }
    },
    required: ['path', 'content']
  };

  async execute(args: { path: string; content: string }): Promise<ToolResult> {
    if (!isNode) {
      return this.error('File tools are not available in browser environment. Please use the API endpoint instead.');
    }

    try {
      const fs = await import('fs/promises');
      const path = await import('path');
      // Ensure directory exists
      const dir = path.dirname(args.path);
      await fs.mkdir(dir, { recursive: true });
      
      await fs.writeFile(args.path, args.content, 'utf-8');
      return this.success(`File written successfully: ${args.path}`);
    } catch (error: any) {
      return this.error(`Failed to write file: ${error.message}`);
    }
  }
}

/**
 * Tool for listing directory contents
 */
export class ListDirectoryTool extends BaseTool {
  name = 'list_directory';
  description = 'List the contents of a directory. Use this when you need to see what files and folders exist in a directory.';
  parameters = {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: 'The absolute path to the directory to list'
      }
    },
    required: ['path']
  };

  async execute(args: { path: string }): Promise<ToolResult> {
    if (!isNode) {
      return this.error('File tools are not available in browser environment. Please use the API endpoint instead.');
    }

    try {
      const fs = await import('fs/promises');
      const entries = await fs.readdir(args.path, { withFileTypes: true });
      const result = entries.map(entry => {
        const type = entry.isDirectory() ? 'directory' : 'file';
        return `${type}: ${entry.name}`;
      }).join('\n');
      
      return this.success(result || 'Directory is empty');
    } catch (error: any) {
      return this.error(`Failed to list directory: ${error.message}`);
    }
  }
}

/**
 * Tool for searching files
 */
export class SearchFilesTool extends BaseTool {
  name = 'search_files';
  description = 'Search for files matching a pattern in a directory. Use this when you need to find files by name or pattern.';
  parameters = {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: 'The absolute path to the directory to search'
      },
      pattern: {
        type: 'string',
        description: 'The search pattern (glob or regex)'
      }
    },
    required: ['path', 'pattern']
  };

  async execute(args: { path: string; pattern: string }): Promise<ToolResult> {
    if (!isNode) {
      return this.error('File tools are not available in browser environment. Please use the API endpoint instead.');
    }

    try {
      const fs = await import('fs/promises');
      const path = await import('path');
      const results: string[] = [];
      
      async function search(dir: string, pattern: string) {
        const entries = await fs.readdir(dir, { withFileTypes: true });
        
        for (const entry of entries) {
          const fullPath = path.join(dir, entry.name);
          
          if (entry.name.includes(pattern) || fullPath.includes(pattern)) {
            results.push(fullPath);
          }
          
          if (entry.isDirectory()) {
            await search(fullPath, pattern);
          }
        }
      }
      
      await search(args.path, args.pattern);
      
      return this.success(results.join('\n') || 'No files found');
    } catch (error: any) {
      return this.error(`Failed to search files: ${error.message}`);
    }
  }
}

/**
 * Tool for creating directories
 */
export class CreateDirectoryTool extends BaseTool {
  name = 'create_directory';
  description = 'Create a new directory at the specified path. Use this when you need to create a new folder.';
  parameters = {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: 'The absolute path to the directory to create'
      }
    },
    required: ['path']
  };

  async execute(args: { path: string }): Promise<ToolResult> {
    if (!isNode) {
      return this.error('File tools are not available in browser environment. Please use the API endpoint instead.');
    }

    try {
      const fs = await import('fs/promises');
      await fs.mkdir(args.path, { recursive: true });
      return this.success(`Directory created successfully: ${args.path}`);
    } catch (error: any) {
      return this.error(`Failed to create directory: ${error.message}`);
    }
  }
}
