/**
 * Agents API - Agent管理接口
 */

import Router from 'koa-router';
import { agentManager, AgentStatus } from '../core/agent-manager';
import { configManager, AgentConfig } from '../core/config-manager';
import { TaskType } from '../core/task';
import { logger } from '../utils/logger';

const router = new Router({ prefix: '/api/agents' });

/**
 * GET /api/agents
 * 获取所有Agent
 */
router.get('/', async (ctx) => {
  try {
    const agents = agentManager.getAllAgents();
    ctx.body = agents;
  } catch (error) {
    logger.error('AgentsAPI', 'Failed to get agents', error as Error);
    ctx.status = 500;
    ctx.body = { error: 'Failed to get agents' };
  }
});

/**
 * POST /api/agents
 * 创建Agent
 */
router.post('/', async (ctx) => {
  try {
    const config = ctx.request.body as AgentConfig;
    
    if (!config || !config.id || !config.name) {
      ctx.status = 400;
      ctx.body = { error: 'Missing required fields: id, name' };
      return;
    }

    // 检查是否已存在
    if (agentManager.getAgent(config.id)) {
      ctx.status = 409;
      ctx.body = { error: 'Agent with this ID already exists' };
      return;
    }

    // 创建Agent
    const agent = agentManager.createAgent(config);
    
    // 同时添加到配置
    configManager.addAgent(config);
    
    logger.info('AgentsAPI', `Agent ${config.id} created`);
    
    ctx.body = {
      success: true,
      agent: {
        id: config.id,
        name: config.name,
        status: 'idle'
      }
    };
  } catch (error) {
    logger.error('AgentsAPI', 'Failed to create agent', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to create agent',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

/**
 * GET /api/agents/:id
 * 获取Agent详情
 */
router.get('/:id', async (ctx) => {
  try {
    const { id } = ctx.params;
    const status = agentManager.getAgentStatus(id);
    
    if (!status) {
      ctx.status = 404;
      ctx.body = { error: 'Agent not found' };
      return;
    }
    
    ctx.body = status;
  } catch (error) {
    logger.error('AgentsAPI', 'Failed to get agent', error as Error);
    ctx.status = 500;
    ctx.body = { error: 'Failed to get agent' };
  }
});

/**
 * PUT /api/agents/:id
 * 更新Agent
 */
router.put('/:id', async (ctx) => {
  try {
    const { id } = ctx.params;
    const updates = ctx.request.body as Partial<AgentConfig>;
    
    const instance = agentManager.getAgentInstance(id);
    if (!instance) {
      ctx.status = 404;
      ctx.body = { error: 'Agent not found' };
      return;
    }

    // 更新Agent配置
    agentManager.updateAgentConfig(id, updates);
    
    // 同时更新配置管理器
    configManager.updateAgent(id, updates);
    
    logger.info('AgentsAPI', `Agent ${id} updated`);
    
    ctx.body = {
      success: true,
      message: 'Agent updated successfully'
    };
  } catch (error) {
    logger.error('AgentsAPI', 'Failed to update agent', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to update agent',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

/**
 * DELETE /api/agents/:id
 * 删除Agent
 */
router.delete('/:id', async (ctx) => {
  try {
    const { id } = ctx.params;
    
    const success = agentManager.deleteAgent(id);
    
    if (!success) {
      ctx.status = 404;
      ctx.body = { error: 'Agent not found' };
      return;
    }
    
    // 同时从配置中删除
    configManager.deleteAgent(id);
    
    logger.info('AgentsAPI', `Agent ${id} deleted`);
    
    ctx.body = {
      success: true,
      message: 'Agent deleted successfully'
    };
  } catch (error) {
    logger.error('AgentsAPI', 'Failed to delete agent', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to delete agent',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

/**
 * GET /api/agents/:id/status
 * 获取Agent状态
 */
router.get('/:id/status', async (ctx) => {
  try {
    const { id } = ctx.params;
    const status = agentManager.getAgentStatus(id);
    
    if (!status) {
      ctx.status = 404;
      ctx.body = { error: 'Agent not found' };
      return;
    }
    
    ctx.body = status;
  } catch (error) {
    logger.error('AgentsAPI', 'Failed to get agent status', error as Error);
    ctx.status = 500;
    ctx.body = { error: 'Failed to get agent status' };
  }
});

/**
 * PUT /api/agents/:id/position
 * 更新Agent位置（用于Canvas）
 */
router.put('/:id/position', async (ctx) => {
  try {
    const { id } = ctx.params;
    const body = ctx.request.body as { x: number; y: number };
    const { x, y } = body;
    
    if (typeof x !== 'number' || typeof y !== 'number') {
      ctx.status = 400;
      ctx.body = { error: 'Invalid position data' };
      return;
    }
    
    const success = agentManager.updateAgentPosition(id, x, y);
    
    if (!success) {
      ctx.status = 404;
      ctx.body = { error: 'Agent not found' };
      return;
    }
    
    ctx.body = {
      success: true,
      message: 'Position updated'
    };
  } catch (error) {
    logger.error('AgentsAPI', 'Failed to update position', error as Error);
    ctx.status = 500;
    ctx.body = { error: 'Failed to update position' };
  }
});

/**
 * POST /api/agents/:id/tasks
 * 提交任务
 */
router.post('/:id/tasks', async (ctx) => {
  try {
    const { id } = ctx.params;
    const body = ctx.request.body as { type: TaskType; payload: any; priority?: number };
    const { type, payload, priority = 5 } = body;
    
    if (!type || !payload) {
      ctx.status = 400;
      ctx.body = { error: 'Missing required fields: type, payload' };
      return;
    }
    
    const task = agentManager.submitTask(id, {
      type,
      payload,
      priority
    });
    
    if (!task) {
      ctx.status = 404;
      ctx.body = { error: 'Agent not found' };
      return;
    }
    
    ctx.body = {
      success: true,
      task
    };
  } catch (error) {
    logger.error('AgentsAPI', 'Failed to submit task', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to submit task',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

/**
 * GET /api/agents/:id/tasks
 * 获取Agent的任务队列
 */
router.get('/:id/tasks', async (ctx) => {
  try {
    const { id } = ctx.params;
    const queue = agentManager.getTaskQueue(id);
    
    if (!queue) {
      ctx.status = 404;
      ctx.body = { error: 'Agent not found' };
      return;
    }
    
    const tasks = queue.getPendingTasks();
    const status = queue.getStatus();
    
    ctx.body = {
      tasks,
      status
    };
  } catch (error) {
    logger.error('AgentsAPI', 'Failed to get tasks', error as Error);
    ctx.status = 500;
    ctx.body = { error: 'Failed to get tasks' };
  }
});

export default router;
