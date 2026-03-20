/**
 * Config API - 配置管理接口
 * 配置由前端加载并通过API传入Server端
 */

import Router from 'koa-router';
import { configManager, Config, AgentConfig, ModelConfig } from '../core/config-manager';
import { agentManager } from '../core/agent-manager';
import { logger } from '../utils/logger';

const router = new Router({ prefix: '/api/config' });

/**
 * POST /api/config/initialize
 * 初始化配置（由前端在应用启动时调用）
 */
router.post('/initialize', async (ctx) => {
  try {
    const config = ctx.request.body as Config;
    
    if (!config || typeof config !== 'object') {
      ctx.status = 400;
      ctx.body = { error: 'Invalid config data' };
      return;
    }

    // 初始化配置管理器
    configManager.initialize(config);
    
    logger.info('ConfigAPI', 'Config initialized from frontend');
    
    ctx.body = {
      success: true,
      message: 'Config initialized successfully',
      agentCount: agentManager.count
    };
  } catch (error) {
    logger.error('ConfigAPI', 'Failed to initialize config', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to initialize config',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

/**
 * GET /api/config
 * 获取完整配置
 */
router.get('/', async (ctx) => {
  try {
    const config = configManager.getConfig();
    
    if (!config) {
      ctx.status = 503;
      ctx.body = { error: 'Config not initialized' };
      return;
    }
    
    ctx.body = config;
  } catch (error) {
    logger.error('ConfigAPI', 'Failed to get config', error as Error);
    ctx.status = 500;
    ctx.body = { error: 'Failed to get config' };
  }
});

/**
 * PUT /api/config
 * 更新完整配置
 */
router.put('/', async (ctx) => {
  try {
    const config = ctx.request.body as Config;
    
    if (!config || typeof config !== 'object') {
      ctx.status = 400;
      ctx.body = { error: 'Invalid config data' };
      return;
    }

    configManager.updateConfig(config);
    
    logger.info('ConfigAPI', 'Config updated');
    
    ctx.body = {
      success: true,
      message: 'Config updated successfully'
    };
  } catch (error) {
    logger.error('ConfigAPI', 'Failed to update config', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to update config',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

/**
 * GET /api/config/user
 * 获取用户配置
 */
router.get('/user', async (ctx) => {
  try {
    const userConfig = configManager.getUserConfig();
    
    if (!userConfig) {
      ctx.status = 503;
      ctx.body = { error: 'Config not initialized' };
      return;
    }
    
    ctx.body = userConfig;
  } catch (error) {
    logger.error('ConfigAPI', 'Failed to get user config', error as Error);
    ctx.status = 500;
    ctx.body = { error: 'Failed to get user config' };
  }
});

/**
 * PUT /api/config/user
 * 更新用户配置
 */
router.put('/user', async (ctx) => {
  try {
    const userConfig = ctx.request.body;
    
    if (!userConfig || typeof userConfig !== 'object') {
      ctx.status = 400;
      ctx.body = { error: 'Invalid user config data' };
      return;
    }

    configManager.updateUserConfig(userConfig);
    
    logger.info('ConfigAPI', 'User config updated');
    
    ctx.body = {
      success: true,
      message: 'User config updated successfully'
    };
  } catch (error) {
    logger.error('ConfigAPI', 'Failed to update user config', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to update user config',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

/**
 * GET /api/config/models
 * 获取所有模型配置
 */
router.get('/models', async (ctx) => {
  try {
    const models = configManager.getModels();
    
    if (!models) {
      ctx.status = 503;
      ctx.body = { error: 'Config not initialized' };
      return;
    }
    
    ctx.body = models;
  } catch (error) {
    logger.error('ConfigAPI', 'Failed to get models', error as Error);
    ctx.status = 500;
    ctx.body = { error: 'Failed to get models' };
  }
});

/**
 * POST /api/config/models
 * 添加/更新模型配置
 */
router.post('/models', async (ctx) => {
  try {
    const body = ctx.request.body as { modelId: string; config: ModelConfig };
    const { modelId, config: modelConfig } = body;
    
    if (!modelId || !modelConfig) {
      ctx.status = 400;
      ctx.body = { error: 'Missing modelId or config' };
      return;
    }

    configManager.setModel(modelId, modelConfig);
    
    logger.info('ConfigAPI', `Model ${modelId} updated`);
    
    ctx.body = {
      success: true,
      message: 'Model updated successfully'
    };
  } catch (error) {
    logger.error('ConfigAPI', 'Failed to update model', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to update model',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

/**
 * DELETE /api/config/models/:modelId
 * 删除模型配置
 */
router.delete('/models/:modelId', async (ctx) => {
  try {
    const { modelId } = ctx.params;
    
    const success = configManager.deleteModel(modelId);
    
    if (!success) {
      ctx.status = 404;
      ctx.body = { error: 'Model not found' };
      return;
    }
    
    logger.info('ConfigAPI', `Model ${modelId} deleted`);
    
    ctx.body = {
      success: true,
      message: 'Model deleted successfully'
    };
  } catch (error) {
    logger.error('ConfigAPI', 'Failed to delete model', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to delete model',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

/**
 * GET /api/config/agents
 * 获取所有Agent配置
 */
router.get('/agents', async (ctx) => {
  try {
    const agents = configManager.getAgents();
    
    if (!agents) {
      ctx.status = 503;
      ctx.body = { error: 'Config not initialized' };
      return;
    }
    
    ctx.body = agents;
  } catch (error) {
    logger.error('ConfigAPI', 'Failed to get agents', error as Error);
    ctx.status = 500;
    ctx.body = { error: 'Failed to get agents' };
  }
});

/**
 * POST /api/config/agents
 * 添加Agent配置
 */
router.post('/agents', async (ctx) => {
  try {
    const agentConfig = ctx.request.body as AgentConfig;
    
    if (!agentConfig || !agentConfig.id) {
      ctx.status = 400;
      ctx.body = { error: 'Invalid agent config data' };
      return;
    }

    configManager.addAgent(agentConfig);
    
    logger.info('ConfigAPI', `Agent ${agentConfig.id} added`);
    
    ctx.body = {
      success: true,
      message: 'Agent added successfully'
    };
  } catch (error) {
    logger.error('ConfigAPI', 'Failed to add agent', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to add agent',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

/**
 * PUT /api/config/agents/:agentId
 * 更新Agent配置
 */
router.put('/agents/:agentId', async (ctx) => {
  try {
    const { agentId } = ctx.params;
    const agentConfig = ctx.request.body as Partial<AgentConfig>;
    
    configManager.updateAgent(agentId, agentConfig);
    
    logger.info('ConfigAPI', `Agent ${agentId} updated`);
    
    ctx.body = {
      success: true,
      message: 'Agent updated successfully'
    };
  } catch (error) {
    logger.error('ConfigAPI', 'Failed to update agent', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to update agent',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

/**
 * DELETE /api/config/agents/:agentId
 * 删除Agent配置
 */
router.delete('/agents/:agentId', async (ctx) => {
  try {
    const { agentId } = ctx.params;
    
    const success = configManager.deleteAgent(agentId);
    
    if (!success) {
      ctx.status = 404;
      ctx.body = { error: 'Agent not found' };
      return;
    }
    
    logger.info('ConfigAPI', `Agent ${agentId} deleted`);
    
    ctx.body = {
      success: true,
      message: 'Agent deleted successfully'
    };
  } catch (error) {
    logger.error('ConfigAPI', 'Failed to delete agent', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to delete agent',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

/**
 * GET /api/config/system
 * 获取系统配置
 */
router.get('/system', async (ctx) => {
  try {
    const systemConfig = configManager.getSystemConfig();
    
    if (!systemConfig) {
      ctx.status = 503;
      ctx.body = { error: 'Config not initialized' };
      return;
    }
    
    ctx.body = systemConfig;
  } catch (error) {
    logger.error('ConfigAPI', 'Failed to get system config', error as Error);
    ctx.status = 500;
    ctx.body = { error: 'Failed to get system config' };
  }
});

/**
 * PUT /api/config/system
 * 更新系统配置
 */
router.put('/system', async (ctx) => {
  try {
    const systemConfig = ctx.request.body;
    
    if (!systemConfig || typeof systemConfig !== 'object') {
      ctx.status = 400;
      ctx.body = { error: 'Invalid system config data' };
      return;
    }

    configManager.updateSystemConfig(systemConfig);
    
    logger.info('ConfigAPI', 'System config updated');
    
    ctx.body = {
      success: true,
      message: 'System config updated successfully'
    };
  } catch (error) {
    logger.error('ConfigAPI', 'Failed to update system config', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to update system config',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

export default router;
