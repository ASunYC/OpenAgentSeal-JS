/**
 * Memory API - 记忆管理接口
 */

import Router from 'koa-router';
import { memoryManager } from '../memory';
import { logger } from '../utils/logger';

const router = new Router({ prefix: '/api/memory' });

/**
 * GET /api/memory/short-term/:agentId
 * 获取Agent的短期记忆
 */
router.get('/short-term/:agentId', async (ctx) => {
  try {
    const { agentId } = ctx.params;
    const limit = parseInt(ctx.query.limit as string) || 50;
    
    const items = memoryManager.getShortTerm(limit);
    
    ctx.body = {
      agentId,
      items,
      count: items.length
    };
  } catch (error) {
    logger.error('MemoryAPI', 'Failed to get short-term memory', error as Error);
    ctx.status = 500;
    ctx.body = { error: 'Failed to get short-term memory' };
  }
});

/**
 * POST /api/memory/short-term/:agentId/clear
 * 清空Agent的短期记忆
 */
router.post('/short-term/:agentId/clear', async (ctx) => {
  try {
    const { agentId } = ctx.params;
    
    memoryManager.clearShortTerm();
    
    logger.info('MemoryAPI', `Short-term memory cleared for agent ${agentId}`);
    
    ctx.body = {
      success: true,
      message: 'Short-term memory cleared'
    };
  } catch (error) {
    logger.error('MemoryAPI', 'Failed to clear short-term memory', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to clear short-term memory',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

/**
 * GET /api/memory/long-term/search
 * 搜索长期记忆
 */
router.get('/long-term/search', async (ctx) => {
  try {
    const query = ctx.query.q as string;
    const limit = parseInt(ctx.query.limit as string) || 10;
    
    if (!query) {
      ctx.status = 400;
      ctx.body = { error: 'Missing query parameter: q' };
      return;
    }
    
    const results = await memoryManager.searchLongTerm(query, limit);
    
    ctx.body = {
      query,
      results,
      count: results.length
    };
  } catch (error) {
    logger.error('MemoryAPI', 'Failed to search long-term memory', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to search long-term memory',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

/**
 * POST /api/memory/compress
 * 压缩短期记忆到长期记忆
 */
router.post('/compress', async (ctx) => {
  try {
    const { agentId } = ctx.request.body as { agentId: string };
    
    if (!agentId) {
      ctx.status = 400;
      ctx.body = { error: 'Missing required field: agentId' };
      return;
    }
    
    await memoryManager.compressToLongTerm();
    
    logger.info('MemoryAPI', `Short-term memory compressed for agent ${agentId}`);
    
    ctx.body = {
      success: true,
      message: 'Memory compressed successfully'
    };
  } catch (error) {
    logger.error('MemoryAPI', 'Failed to compress memory', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to compress memory',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

/**
 * GET /api/memory/stats
 * 获取记忆统计信息
 */
router.get('/stats', async (ctx) => {
  try {
    const stats = await memoryManager.getStats();
    
    ctx.body = stats;
  } catch (error) {
    logger.error('MemoryAPI', 'Failed to get memory stats', error as Error);
    ctx.status = 500;
    ctx.body = { error: 'Failed to get memory stats' };
  }
});

export default router;
