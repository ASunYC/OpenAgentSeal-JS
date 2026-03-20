/**
 * CoTMemoryIntegration - CoT与记忆系统集成
 * 将CoT步骤自动存入短期记忆，支持后续检索
 */

import { EventEmitter } from 'events';
import { randomUUID } from 'crypto';
import { CoTStep, ChainOfThought, CoTStepType } from './types';
import { logger } from '../utils/logger';

// 短期记忆项（简化版本，后续与完整记忆系统对接）
export interface CoTShortTermMemoryItem {
  id: string;
  timestamp: Date;
  type: 'message' | 'thought' | 'action' | 'observation' | 'tool_result' | 'reflection' | 'conclusion';
  content: string;
  metadata?: Record<string, any>;
}

// 长期记忆项（简化版本）
export interface CoTLongTermMemoryItem {
  id: string;
  timestamp: Date;
  type: 'conversation_summary' | 'user_preference' | 'entity' | 'fact';
  content: string;
  embedding?: number[];
  metadata?: Record<string, any>;
}

// 短期记忆接口（简化版本）
export interface CoTShortTermMemory {
  add(item: CoTShortTermMemoryItem): void;
  getRecent(n: number): CoTShortTermMemoryItem[];
  getByTask(taskId: string): CoTShortTermMemoryItem[];
  clear(): void;
}

// 长期记忆接口（简化版本）
export interface CoTLongTermMemory {
  store(item: CoTLongTermMemoryItem): Promise<void>;
  search(query: string, limit?: number): Promise<CoTLongTermMemoryItem[]>;
}

export class CoTMemoryIntegration extends EventEmitter {
  private shortTermMemory: CoTShortTermMemory;
  private longTermMemory?: CoTLongTermMemory;
  private chainCache: Map<string, ChainOfThought> = new Map();

  constructor(shortTermMemory: CoTShortTermMemory, longTermMemory?: CoTLongTermMemory) {
    super();
    this.shortTermMemory = shortTermMemory;
    this.longTermMemory = longTermMemory;
  }

  /**
   * 将CoT步骤存入短期记忆
   */
  async persistStep(step: CoTStep): Promise<void> {
    const memoryItem: CoTShortTermMemoryItem = {
      id: step.id,
      timestamp: step.timestamp,
      type: this.mapStepTypeToMemoryType(step.type),
      content: step.content,
      metadata: {
        taskId: step.taskId,
        reasoning: step.reasoning,
        stepType: step.type,
        status: step.status,
        order: step.order,
        ...step.metadata,
      },
    };

    this.shortTermMemory.add(memoryItem);

    logger.debug('CoTMemoryIntegration', `Step ${step.id} persisted to short-term memory`, {
      type: step.type,
    });

    this.emit('step:persisted', { step, memoryItem });
  }

  /**
   * 批量保存步骤到短期记忆
   */
  async persistSteps(steps: CoTStep[]): Promise<void> {
    for (const step of steps) {
      await this.persistStep(step);
    }

    logger.info('CoTMemoryIntegration', `${steps.length} steps persisted to short-term memory`);
  }

  /**
   * 映射步骤类型到记忆类型
   */
  private mapStepTypeToMemoryType(stepType: CoTStepType): CoTShortTermMemoryItem['type'] {
    switch (stepType) {
      case CoTStepType.THOUGHT:
        return 'thought';
      case CoTStepType.ACTION:
        return 'action';
      case CoTStepType.OBSERVATION:
        return 'observation';
      case CoTStepType.REFLECTION:
        return 'reflection';
      case CoTStepType.CONCLUSION:
        return 'conclusion';
      default:
        return 'message';
    }
  }

  /**
   * 从记忆恢复CoT上下文
   */
  async restoreContext(taskId: string): Promise<any> {
    const recentSteps = this.shortTermMemory.getByTask(taskId);
    
    if (recentSteps.length === 0) {
      return null;
    }

    const context = this.rebuildContext(recentSteps);

    logger.debug('CoTMemoryIntegration', `Context restored for task ${taskId}`, {
      stepCount: recentSteps.length,
    });

    return context;
  }

  /**
   * 重建上下文
   */
  private rebuildContext(steps: CoTShortTermMemoryItem[]): any {
    const context: any = {
      thoughts: [],
      actions: [],
      observations: [],
      reflections: [],
      conclusion: null,
    };

    for (const step of steps) {
      switch (step.type) {
        case 'thought':
          context.thoughts.push(step.content);
          break;
        case 'action':
          context.actions.push({
            content: step.content,
            toolName: step.metadata?.toolName,
            toolArgs: step.metadata?.toolArgs,
          });
          break;
        case 'observation':
          context.observations.push({
            content: step.content,
            toolResult: step.metadata?.toolResult,
          });
          break;
        case 'reflection':
          context.reflections.push({
            content: step.content,
            revisionOf: step.metadata?.revisionOf,
          });
          break;
        case 'conclusion':
          context.conclusion = step.content;
          break;
      }
    }

    return context;
  }

  /**
   * 压缩CoT为长期记忆
   */
  async compressToLongTerm(chain: ChainOfThought): Promise<CoTLongTermMemoryItem | null> {
    if (!this.longTermMemory) {
      logger.warn('CoTMemoryIntegration', 'Long-term memory not available');
      return null;
    }

    const summary = this.summarizeChain(chain);
    
    const memoryItem: CoTLongTermMemoryItem = {
      id: chain.id,
      timestamp: new Date(),
      type: 'conversation_summary',
      content: summary,
      metadata: {
        taskId: chain.taskId,
        stepCount: chain.steps.length,
        conclusion: this.extractConclusion(chain),
        duration: chain.updatedAt.getTime() - chain.createdAt.getTime(),
      },
    };

    await this.longTermMemory.store(memoryItem);

    logger.info('CoTMemoryIntegration', `Chain ${chain.id} compressed to long-term memory`);
    this.emit('chain:compressed', { chain, memoryItem });

    return memoryItem;
  }

  /**
   * 总结思维链
   */
  private summarizeChain(chain: ChainOfThought): string {
    const parts: string[] = [];

    // 添加任务信息
    parts.push(`任务: ${chain.context.task?.message || '未知任务'}`);
    parts.push('');

    // 添加关键思考
    const keyThoughts = chain.steps
      .filter(s => s.type === CoTStepType.THOUGHT)
      .slice(0, 3);
    
    if (keyThoughts.length > 0) {
      parts.push('关键思考:');
      keyThoughts.forEach((thought, i) => {
        parts.push(`${i + 1}. ${thought.content.substring(0, 100)}...`);
      });
      parts.push('');
    }

    // 添加执行的动作
    const actions = chain.steps.filter(s => s.type === CoTStepType.ACTION);
    if (actions.length > 0) {
      parts.push(`执行了 ${actions.length} 个动作`);
    }

    // 添加结论
    const conclusion = this.extractConclusion(chain);
    if (conclusion) {
      parts.push('');
      parts.push(`结论: ${conclusion.substring(0, 200)}...`);
    }

    return parts.join('\n');
  }

  /**
   * 提取结论
   */
  private extractConclusion(chain: ChainOfThought): string | null {
    const conclusionStep = chain.steps.find(s => s.type === CoTStepType.CONCLUSION);
    return conclusionStep?.content || null;
  }

  /**
   * 缓存思维链
   */
  cacheChain(chain: ChainOfThought): void {
    this.chainCache.set(chain.id, chain);
    
    // 限制缓存大小
    if (this.chainCache.size > 100) {
      const firstKey = this.chainCache.keys().next().value;
      if (firstKey) {
        this.chainCache.delete(firstKey);
      }
    }
  }

  /**
   * 获取缓存的思维链
   */
  getCachedChain(chainId: string): ChainOfThought | undefined {
    return this.chainCache.get(chainId);
  }

  /**
   * 清除缓存
   */
  clearCache(): void {
    this.chainCache.clear();
    logger.info('CoTMemoryIntegration', 'Chain cache cleared');
  }

  /**
   * 获取任务的最近步骤
   */
  getRecentSteps(taskId: string, n: number = 10): CoTShortTermMemoryItem[] {
    const allSteps = this.shortTermMemory.getByTask(taskId);
    return allSteps.slice(-n);
  }

  /**
   * 搜索相关记忆
   */
  async searchRelevantMemories(query: string, limit: number = 5): Promise<CoTLongTermMemoryItem[]> {
    if (!this.longTermMemory) {
      return [];
    }

    return this.longTermMemory.search(query, limit);
  }

  /**
   * 构建增强上下文（结合历史记忆）
   */
  async buildEnhancedContext(taskId: string, currentQuery: string): Promise<any> {
    // 获取短期记忆
    const recentSteps = this.getRecentSteps(taskId, 10);
    
    // 获取相关长期记忆
    const relevantMemories = await this.searchRelevantMemories(currentQuery, 3);

    return {
      recentContext: this.rebuildContext(recentSteps),
      relevantHistory: relevantMemories.map(m => ({
        content: m.content,
        timestamp: m.timestamp,
        type: m.type,
      })),
      currentQuery,
    };
  }

  /**
   * 清理过期缓存
   */
  cleanupCache(maxAge: number = 3600000): void {
    // 1小时的默认过期时间
    const now = Date.now();
    const toDelete: string[] = [];

    for (const [id, chain] of this.chainCache) {
      if (now - chain.updatedAt.getTime() > maxAge) {
        toDelete.push(id);
      }
    }

    for (const id of toDelete) {
      this.chainCache.delete(id);
    }

    if (toDelete.length > 0) {
      logger.debug('CoTMemoryIntegration', `Cleaned up ${toDelete.length} cached chains`);
    }
  }
}

// 简单的内存短期记忆实现（用于测试和开发）
export class InMemoryShortTermMemory implements CoTShortTermMemory {
  private memory: CoTShortTermMemoryItem[] = [];
  private maxItems: number = 1000;

  add(item: CoTShortTermMemoryItem): void {
    this.memory.push(item);

    // 限制大小
    if (this.memory.length > this.maxItems) {
      this.memory.shift();
    }
  }

  getRecent(n: number): CoTShortTermMemoryItem[] {
    return this.memory.slice(-n);
  }

  getByTask(taskId: string): CoTShortTermMemoryItem[] {
    return this.memory.filter(item => item.metadata?.taskId === taskId);
  }

  clear(): void {
    this.memory = [];
  }

  get size(): number {
    return this.memory.length;
  }
}

// 导出单例（使用内存实现）
export const inMemoryShortTermMemory = new InMemoryShortTermMemory();
export const cotMemoryIntegration = new CoTMemoryIntegration(inMemoryShortTermMemory);
