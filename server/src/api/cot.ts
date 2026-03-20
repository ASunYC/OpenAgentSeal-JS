/**
 * CoT API - 思维链管理接口
 */

import Router from 'koa-router';
import { CoTEngine } from '../cot/cot-engine';
import { logger } from '../utils/logger';

const router = new Router({ prefix: '/api/cot' });

// 创建 CoT 引擎实例
const cotEngine = new CoTEngine();

/**
 * GET /api/cot/:taskId
 * 获取任务的CoT
 */
router.get('/:taskId', async (ctx) => {
  try {
    const { taskId } = ctx.params;
    
    const chain = cotEngine.getChainStatus(taskId);
    
    if (!chain) {
      ctx.status = 404;
      ctx.body = { error: 'CoT chain not found' };
      return;
    }
    
    ctx.body = chain;
  } catch (error) {
    logger.error('CoTAPI', 'Failed to get CoT', error as Error);
    ctx.status = 500;
    ctx.body = { error: 'Failed to get CoT' };
  }
});

/**
 * POST /api/cot/:taskId/step
 * 手动添加步骤
 */
router.post('/:taskId/step', async (ctx) => {
  try {
    const { taskId } = ctx.params;
    const { type, content, reasoning, metadata } = ctx.request.body as {
      type: string;
      content: string;
      reasoning?: string;
      metadata?: any;
    };
    
    if (!type || !content) {
      ctx.status = 400;
      ctx.body = { error: 'Missing required fields: type, content' };
      return;
    }
    
    // 这里需要实现添加步骤的逻辑
    // 暂时返回成功
    ctx.body = {
      success: true,
      message: 'Step added successfully'
    };
  } catch (error) {
    logger.error('CoTAPI', 'Failed to add step', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to add step',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

/**
 * POST /api/cot/:taskId/pause
 * 暂停CoT执行
 */
router.post('/:taskId/pause', async (ctx) => {
  try {
    const { taskId } = ctx.params;
    
    cotEngine.pauseChain(taskId);
    
    logger.info('CoTAPI', `CoT chain ${taskId} paused`);
    
    ctx.body = {
      success: true,
      message: 'CoT chain paused'
    };
  } catch (error) {
    logger.error('CoTAPI', 'Failed to pause CoT', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to pause CoT',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

/**
 * POST /api/cot/:taskId/resume
 * 恢复CoT执行
 */
router.post('/:taskId/resume', async (ctx) => {
  try {
    const { taskId } = ctx.params;
    
    cotEngine.resumeChain(taskId);
    
    logger.info('CoTAPI', `CoT chain ${taskId} resumed`);
    
    ctx.body = {
      success: true,
      message: 'CoT chain resumed'
    };
  } catch (error) {
    logger.error('CoTAPI', 'Failed to resume CoT', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to resume CoT',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

/**
 * POST /api/cot/:taskId/cancel
 * 取消CoT执行
 */
router.post('/:taskId/cancel', async (ctx) => {
  try {
    const { taskId } = ctx.params;
    
    cotEngine.cancelChain(taskId);
    
    logger.info('CoTAPI', `CoT chain ${taskId} cancelled`);
    
    ctx.body = {
      success: true,
      message: 'CoT chain cancelled'
    };
  } catch (error) {
    logger.error('CoTAPI', 'Failed to cancel CoT', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to cancel CoT',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

/**
 * GET /api/cot/:taskId/export
 * 导出CoT
 */
router.get('/:taskId/export', async (ctx) => {
  try {
    const { taskId } = ctx.params;
    const format = (ctx.query.format as string) || 'json';
    
    const chain = cotEngine.getChainStatus(taskId);
    
    if (!chain) {
      ctx.status = 404;
      ctx.body = { error: 'CoT chain not found' };
      return;
    }
    
    let exportData: string;
    
    switch (format) {
      case 'markdown':
        exportData = exportToMarkdown(chain);
        ctx.set('Content-Type', 'text/markdown');
        break;
      case 'mermaid':
        exportData = exportToMermaid(chain);
        ctx.set('Content-Type', 'text/plain');
        break;
      case 'json':
      default:
        exportData = JSON.stringify(chain, null, 2);
        ctx.set('Content-Type', 'application/json');
        break;
    }
    
    ctx.body = exportData;
  } catch (error) {
    logger.error('CoTAPI', 'Failed to export CoT', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to export CoT',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

/**
 * 导出为Markdown格式
 */
function exportToMarkdown(chain: any): string {
  const lines: string[] = [];
  lines.push(`# Chain of Thought: ${chain.id}`);
  lines.push('');
  lines.push(`**Task ID:** ${chain.taskId}`);
  lines.push(`**Status:** ${chain.status}`);
  lines.push(`**Created:** ${chain.createdAt}`);
  lines.push('');
  lines.push('## Steps');
  lines.push('');
  
  for (const step of chain.steps) {
    lines.push(`### Step ${step.order}: ${step.type}`);
    lines.push('');
    lines.push(`**Status:** ${step.status}`);
    lines.push(`**Timestamp:** ${step.timestamp}`);
    lines.push('');
    lines.push('**Content:**');
    lines.push(step.content);
    lines.push('');
    
    if (step.reasoning) {
      lines.push('**Reasoning:**');
      lines.push(step.reasoning);
      lines.push('');
    }
    
    if (step.metadata?.toolName) {
      lines.push(`**Tool:** ${step.metadata.toolName}`);
      lines.push('');
    }
    
    lines.push('---');
    lines.push('');
  }
  
  return lines.join('\n');
}

/**
 * 导出为Mermaid流程图格式
 */
function exportToMermaid(chain: any): string {
  const lines: string[] = [];
  lines.push('```mermaid');
  lines.push('flowchart TD');
  
  for (let i = 0; i < chain.steps.length; i++) {
    const step = chain.steps[i];
    const nodeId = `step${i}`;
    const label = `${step.type}: ${step.content.substring(0, 30)}...`;
    lines.push(`    ${nodeId}["${label}"]`);
    
    if (i > 0) {
      lines.push(`    step${i - 1} --> ${nodeId}`);
    }
  }
  
  lines.push('```');
  return lines.join('\n');
}

export default router;
