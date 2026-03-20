/**
 * Tasks API - 任务管理接口
 */

import Router from 'koa-router';
import { agentManager } from '../core/agent-manager';
import { logger } from '../utils/logger';

const router = new Router({ prefix: '/api/tasks' });

/**
 * GET /api/tasks
 * 获取任务列表（所有Agent的任务）
 */
router.get('/', async (ctx) => {
  try {
    const agents = agentManager.getAllAgents();
    const allTasks: any[] = [];
    
    for (const agent of agents) {
      const queue = agentManager.getTaskQueue(agent.id);
      if (queue) {
        const tasks = queue.getPendingTasks();
        const status = queue.getStatus();
        allTasks.push({
          agentId: agent.id,
          agentName: agent.name,
          tasks,
          status
        });
      }
    }
    
    ctx.body = allTasks;
  } catch (error) {
    logger.error('TasksAPI', 'Failed to get tasks', error as Error);
    ctx.status = 500;
    ctx.body = { error: 'Failed to get tasks' };
  }
});

/**
 * GET /api/tasks/:id
 * 获取任务详情
 */
router.get('/:id', async (ctx) => {
  try {
    const { id } = ctx.params;
    
    // 在所有Agent的队列中查找任务
    const agents = agentManager.getAllAgents();
    for (const agent of agents) {
      const queue = agentManager.getTaskQueue(agent.id);
      if (queue) {
        const task = queue.findTask(id);
        if (task) {
          ctx.body = {
            ...task,
            agentId: agent.id,
            agentName: agent.name
          };
          return;
        }
      }
    }
    
    ctx.status = 404;
    ctx.body = { error: 'Task not found' };
  } catch (error) {
    logger.error('TasksAPI', 'Failed to get task', error as Error);
    ctx.status = 500;
    ctx.body = { error: 'Failed to get task' };
  }
});

/**
 * POST /api/tasks/:id/cancel
 * 取消任务
 */
router.post('/:id/cancel', async (ctx) => {
  try {
    const { id } = ctx.params;
    
    // 在所有Agent的队列中查找并取消任务
    const agents = agentManager.getAllAgents();
    for (const agent of agents) {
      const queue = agentManager.getTaskQueue(agent.id);
      if (queue) {
        const success = queue.cancel(id);
        if (success) {
          logger.info('TasksAPI', `Task ${id} cancelled`);
          ctx.body = {
            success: true,
            message: 'Task cancelled successfully'
          };
          return;
        }
      }
    }
    
    ctx.status = 404;
    ctx.body = { error: 'Task not found' };
  } catch (error) {
    logger.error('TasksAPI', 'Failed to cancel task', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to cancel task',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

/**
 * POST /api/tasks/:id/pause
 * 暂停任务队列
 */
router.post('/:id/pause', async (ctx) => {
  try {
    const { id } = ctx.params;
    
    const queue = agentManager.getTaskQueue(id);
    if (!queue) {
      ctx.status = 404;
      ctx.body = { error: 'Agent not found' };
      return;
    }
    
    queue.pause();
    
    logger.info('TasksAPI', `Task queue for agent ${id} paused`);
    
    ctx.body = {
      success: true,
      message: 'Task queue paused'
    };
  } catch (error) {
    logger.error('TasksAPI', 'Failed to pause task queue', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to pause task queue',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

/**
 * POST /api/tasks/:id/resume
 * 恢复任务队列
 */
router.post('/:id/resume', async (ctx) => {
  try {
    const { id } = ctx.params;
    
    const queue = agentManager.getTaskQueue(id);
    if (!queue) {
      ctx.status = 404;
      ctx.body = { error: 'Agent not found' };
      return;
    }
    
    queue.resume();
    
    logger.info('TasksAPI', `Task queue for agent ${id} resumed`);
    
    ctx.body = {
      success: true,
      message: 'Task queue resumed'
    };
  } catch (error) {
    logger.error('TasksAPI', 'Failed to resume task queue', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to resume task queue',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

export default router;
