/**
 * MCP API - MCP管理接口
 */

import Router from 'koa-router';
import { MCPLoader } from '../tools/mcp-loader';
import { logger } from '../utils/logger';
import * as fs from 'fs';
import * as path from 'path';

const router = new Router({ prefix: '/api/mcp' });

// 判断是否为开发环境
const isDev = process.env.NODE_ENV !== 'production';

/**
 * 获取 MCP 配置文件路径
 * 开发环境：使用项目根目录下的 server/web/config/
 * 生产环境：使用运行目录下的 web/config/
 */
function getMCPConfigPath(): string {
  if (isDev) {
    // 开发环境：__dirname 是 server/src/api/，需要回到项目根目录再进入 server/web/config/
    return path.join(__dirname, '../../web/config/mcp.json');
  } else {
    // 生产环境：使用运行目录下的 web/config/
    return path.join(process.cwd(), 'web/config/mcp.json');
  }
}

// MCP 配置文件路径
const MCP_CONFIG_PATH = getMCPConfigPath();

/**
 * 读取MCP配置
 */
function readMCPConfig(): any {
  try {
    if (fs.existsSync(MCP_CONFIG_PATH)) {
      const content = fs.readFileSync(MCP_CONFIG_PATH, 'utf-8');
      return JSON.parse(content);
    }
  } catch (error) {
    logger.error('MCPAPI', 'Failed to read MCP config', error as Error);
  }
  return { mcpServers: {} };
}

/**
 * 写入MCP配置
 */
function writeMCPConfig(config: any): void {
  try {
    fs.writeFileSync(MCP_CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8');
  } catch (error) {
    logger.error('MCPAPI', 'Failed to write MCP config', error as Error);
    throw error;
  }
}

/**
 * GET /api/mcp
 * 获取所有MCP配置
 */
router.get('/', async (ctx) => {
  try {
    const config = readMCPConfig();
    const mcpServers = config.mcpServers || {};
    
    // 转换为前端友好的格式
    const mcpList = Object.entries(mcpServers).map(([name, serverConfig]: [string, any]) => ({
      name,
      command: serverConfig.command,
      args: serverConfig.args || [],
      env: serverConfig.env || {},
      enabled: serverConfig.enabled !== false, // 默认启用
      description: serverConfig.description || ''
    }));
    
    ctx.body = mcpList;
  } catch (error) {
    logger.error('MCPAPI', 'Failed to get MCP config', error as Error);
    ctx.status = 500;
    ctx.body = { error: 'Failed to get MCP config' };
  }
});

/**
 * POST /api/mcp
 * 添加MCP
 */
router.post('/', async (ctx) => {
  try {
    const { name, command, args, env, description } = ctx.request.body as {
      name: string;
      command: string;
      args?: string[];
      env?: Record<string, string>;
      description?: string;
    };
    
    if (!name || !command) {
      ctx.status = 400;
      ctx.body = { error: 'Missing required fields: name, command' };
      return;
    }
    
    const config = readMCPConfig();
    config.mcpServers = config.mcpServers || {};
    
    if (config.mcpServers[name]) {
      ctx.status = 409;
      ctx.body = { error: 'MCP with this name already exists' };
      return;
    }
    
    config.mcpServers[name] = {
      command,
      args: args || [],
      env: env || {},
      enabled: true,
      description: description || ''
    };
    
    writeMCPConfig(config);
    
    logger.info('MCPAPI', `MCP ${name} added`);
    
    ctx.body = {
      success: true,
      message: 'MCP added successfully'
    };
  } catch (error) {
    logger.error('MCPAPI', 'Failed to add MCP', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to add MCP',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

/**
 * PUT /api/mcp/:name
 * 更新MCP
 */
router.put('/:name', async (ctx) => {
  try {
    const { name } = ctx.params;
    const updates = ctx.request.body as Partial<{
      command: string;
      args: string[];
      env: Record<string, string>;
      description: string;
    }>;
    
    const config = readMCPConfig();
    config.mcpServers = config.mcpServers || {};
    
    if (!config.mcpServers[name]) {
      ctx.status = 404;
      ctx.body = { error: 'MCP not found' };
      return;
    }
    
    config.mcpServers[name] = {
      ...config.mcpServers[name],
      ...updates
    };
    
    writeMCPConfig(config);
    
    logger.info('MCPAPI', `MCP ${name} updated`);
    
    ctx.body = {
      success: true,
      message: 'MCP updated successfully'
    };
  } catch (error) {
    logger.error('MCPAPI', 'Failed to update MCP', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to update MCP',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

/**
 * DELETE /api/mcp/:name
 * 删除MCP
 */
router.delete('/:name', async (ctx) => {
  try {
    const { name } = ctx.params;
    
    const config = readMCPConfig();
    config.mcpServers = config.mcpServers || {};
    
    if (!config.mcpServers[name]) {
      ctx.status = 404;
      ctx.body = { error: 'MCP not found' };
      return;
    }
    
    delete config.mcpServers[name];
    writeMCPConfig(config);
    
    logger.info('MCPAPI', `MCP ${name} deleted`);
    
    ctx.body = {
      success: true,
      message: 'MCP deleted successfully'
    };
  } catch (error) {
    logger.error('MCPAPI', 'Failed to delete MCP', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to delete MCP',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

/**
 * PUT /api/mcp/:name/enable
 * 启用MCP
 */
router.put('/:name/enable', async (ctx) => {
  try {
    const { name } = ctx.params;
    
    const config = readMCPConfig();
    config.mcpServers = config.mcpServers || {};
    
    if (!config.mcpServers[name]) {
      ctx.status = 404;
      ctx.body = { error: 'MCP not found' };
      return;
    }
    
    config.mcpServers[name].enabled = true;
    writeMCPConfig(config);
    
    logger.info('MCPAPI', `MCP ${name} enabled`);
    
    ctx.body = {
      success: true,
      message: 'MCP enabled successfully'
    };
  } catch (error) {
    logger.error('MCPAPI', 'Failed to enable MCP', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to enable MCP',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

/**
 * PUT /api/mcp/:name/disable
 * 禁用MCP
 */
router.put('/:name/disable', async (ctx) => {
  try {
    const { name } = ctx.params;
    
    const config = readMCPConfig();
    config.mcpServers = config.mcpServers || {};
    
    if (!config.mcpServers[name]) {
      ctx.status = 404;
      ctx.body = { error: 'MCP not found' };
      return;
    }
    
    config.mcpServers[name].enabled = false;
    writeMCPConfig(config);
    
    logger.info('MCPAPI', `MCP ${name} disabled`);
    
    ctx.body = {
      success: true,
      message: 'MCP disabled successfully'
    };
  } catch (error) {
    logger.error('MCPAPI', 'Failed to disable MCP', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to disable MCP',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

export default router;
