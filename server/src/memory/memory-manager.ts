/**
 * MemoryManager - 记忆管理器
 * 统一接口管理短期/长期记忆和时序图谱
 * 自动管理记忆流转
 */

import { EventEmitter } from 'events';
import { randomUUID } from 'crypto';
import { ShortTermMemory, ShortTermMemoryConfig } from './short-term-memory';
import { LongTermMemory, LongTermMemoryConfig } from './long-term-memory';
import { TemporalGraphRAG } from './temporal-graph-rag';
import { 
  ShortTermMemoryItem, 
  LongTermMemoryItem, 
  MemoryContext,
  MemoryItemType,
  Entity,
  Relation 
} from './types';
import { Task } from '../core/task';
import { logger } from '../utils/logger';

export interface MemoryManagerConfig {
  shortTerm: ShortTermMemoryConfig;
  longTerm: LongTermMemoryConfig;
  autoCompress: boolean; // 是否自动压缩短期记忆到长期记忆
  compressionThreshold: number; // 触发压缩的阈值
}

export class MemoryManager extends EventEmitter {
  private shortTerm: ShortTermMemory;
  private longTerm: LongTermMemory;
  private graphRAG: TemporalGraphRAG;
  private config: MemoryManagerConfig;
  private taskContexts: Map<string, MemoryContext> = new Map();

  constructor(
    shortTerm?: ShortTermMemory,
    longTerm?: LongTermMemory,
    graphRAG?: TemporalGraphRAG,
    config?: Partial<MemoryManagerConfig>
  ) {
    super();
    
    this.shortTerm = shortTerm || new ShortTermMemory();
    this.longTerm = longTerm || new LongTermMemory();
    this.graphRAG = graphRAG || new TemporalGraphRAG();
    
    this.config = {
      shortTerm: this.shortTerm.getConfig(),
      longTerm: this.longTerm.getConfig(),
      autoCompress: true,
      compressionThreshold: 80,
      ...config,
    };

    // 监听短期记忆压缩事件
    this.shortTerm.on('memory:compressed', (data) => {
      if (this.config.autoCompress) {
        this.compressToLongTerm(data.summary);
      }
    });
  }

  /**
   * 初始化
   */
  async initialize(): Promise<void> {
    await this.longTerm.initialize();
    logger.info('MemoryManager', 'Initialized');
    this.emit('initialized');
  }

  // ==================== 短期记忆操作 ====================

  /**
   * 添加短期记忆
   */
  addToShortTerm(item: ShortTermMemoryItem): void {
    this.shortTerm.add(item);
    this.emit('short-term:added', item);
  }

  /**
   * 批量添加短期记忆
   */
  addBatchToShortTerm(items: ShortTermMemoryItem[]): void {
    this.shortTerm.addBatch(items);
    this.emit('short-term:batch-added', items);
  }

  /**
   * 获取短期记忆
   */
  getShortTerm(n: number = 10): ShortTermMemoryItem[] {
    return this.shortTerm.getRecent(n);
  }

  /**
   * 获取任务的短期记忆
   */
  getShortTermByTask(taskId: string): ShortTermMemoryItem[] {
    return this.shortTerm.getByTask(taskId);
  }

  /**
   * 清空短期记忆
   */
  clearShortTerm(): void {
    this.shortTerm.clear();
    this.emit('short-term:cleared');
  }

  // ==================== 长期记忆操作 ====================

  /**
   * 存储到长期记忆
   */
  async storeToLongTerm(item: LongTermMemoryItem): Promise<void> {
    await this.longTerm.store(item);
    this.emit('long-term:stored', item);
  }

  /**
   * 搜索长期记忆
   */
  async searchLongTerm(query: string, limit: number = 10): Promise<LongTermMemoryItem[]> {
    const result = await this.longTerm.search(query, limit);
    return result.items;
  }

  /**
   * 语义搜索长期记忆
   */
  async semanticSearch(query: string, limit: number = 5): Promise<LongTermMemoryItem[]> {
    const result = await this.longTerm.semanticSearch(query, limit);
    return result.items;
  }

  /**
   * 清空长期记忆
   */
  async clearLongTerm(): Promise<void> {
    await this.longTerm.clear();
    this.emit('long-term:cleared');
  }

  // ==================== 图谱操作 ====================

  /**
   * 添加实体到图谱
   */
  addEntity(entity: Omit<Entity, 'id' | 'createdAt' | 'updatedAt'>): Entity {
    const newEntity = this.graphRAG.addEntity(entity);
    this.emit('graph:entity-added', newEntity);
    return newEntity;
  }

  /**
   * 添加关系到图谱
   */
  addRelation(relation: Omit<Relation, 'id' | 'timestamp'>): Relation {
    const newRelation = this.graphRAG.addRelation(relation);
    this.emit('graph:relation-added', newRelation);
    return newRelation;
  }

  /**
   * 多跳推理
   */
  reason(startName: string, targetName: string, maxHops: number = 3) {
    return this.graphRAG.reasonByName(startName, targetName, maxHops);
  }

  // ==================== 任务上下文管理 ====================

  /**
   * 任务开始时的处理
   */
  async processTaskStart(task: Task): Promise<MemoryContext> {
    const context: MemoryContext = {
      shortTerm: [],
      longTerm: [],
    };

    // 从长期记忆中检索相关信息
    if (task.payload?.message) {
      const relevantMemories = await this.semanticSearch(task.payload.message, 5);
      context.longTerm = relevantMemories;
    }

    // 存储任务上下文
    this.taskContexts.set(task.id, context);

    logger.debug('MemoryManager', `Task ${task.id} context prepared`, {
      shortTermCount: context.shortTerm.length,
      longTermCount: context.longTerm.length,
    });

    this.emit('task:context-prepared', { taskId: task.id, context });
    return context;
  }

  /**
   * 任务完成时的处理
   */
  async processTaskComplete(task: Task): Promise<void> {
    const context = this.taskContexts.get(task.id);
    if (!context) {
      return;
    }

    // 获取任务的短期记忆
    const taskMemories = this.shortTerm.getByTask(task.id);

    // 生成摘要并存储到长期记忆
    if (taskMemories.length > 0) {
      const summary = this.generateTaskSummary(task, taskMemories);
      
      const longTermItem: LongTermMemoryItem = {
        id: randomUUID(),
        timestamp: new Date(),
        type: 'conversation_summary',
        content: summary,
        metadata: {
          taskId: task.id,
          taskType: task.type,
          agentId: task.agentId,
          memoryCount: taskMemories.length,
        },
      };

      await this.storeToLongTerm(longTermItem);

      // 提取实体和关系
      await this.extractEntitiesAndRelations(task, taskMemories);
    }

    // 清理任务上下文
    this.taskContexts.delete(task.id);

    logger.info('MemoryManager', `Task ${task.id} completed and memories processed`);
    this.emit('task:completed', { taskId: task.id });
  }

  /**
   * 获取任务上下文
   */
  getContext(task: Task): MemoryContext {
    return this.taskContexts.get(task.id) || { shortTerm: [], longTerm: [] };
  }

  /**
   * 生成任务摘要
   */
  private generateTaskSummary(task: Task, memories: ShortTermMemoryItem[]): string {
    const parts: string[] = [];
    
    parts.push(`任务类型: ${task.type}`);
    parts.push(`任务ID: ${task.id}`);
    
    if (task.payload?.message) {
      parts.push(`用户输入: ${task.payload.message.substring(0, 100)}...`);
    }

    const thoughts = memories.filter(m => m.type === 'thought');
    const actions = memories.filter(m => m.type === 'action');
    const conclusions = memories.filter(m => m.type === 'conclusion');

    if (thoughts.length > 0) {
      parts.push(`思考次数: ${thoughts.length}`);
    }

    if (actions.length > 0) {
      const toolNames = [...new Set(actions.map(a => a.metadata?.toolName).filter(Boolean))];
      parts.push(`使用工具: ${toolNames.join(', ')}`);
    }

    if (conclusions.length > 0) {
      parts.push(`结论: ${conclusions[conclusions.length - 1].content.substring(0, 200)}...`);
    }

    return parts.join('\n');
  }

  /**
   * 提取实体和关系
   */
  private async extractEntitiesAndRelations(
    task: Task, 
    memories: ShortTermMemoryItem[]
  ): Promise<void> {
    // 简单的实体提取（实际项目中应使用NLP）
    const content = memories.map(m => m.content).join(' ');
    
    // 提取可能的实体（这里使用简单的关键词匹配）
    const entityPatterns = [
      { type: 'person', pattern: /[A-Z][a-z]+ [A-Z][a-z]+/g },
      { type: 'organization', pattern: /[A-Z][a-z]* (?:Corp|Inc|Ltd|Company)/g },
      { type: 'technology', pattern: /(?:AI|ML|API|SDK|Framework|Library)/gi },
    ];

    const extractedEntities = new Set<string>();

    for (const { pattern } of entityPatterns) {
      const matches = content.match(pattern) || [];
      matches.forEach(match => extractedEntities.add(match));
    }

    // 添加到图谱
    const entityMap = new Map<string, Entity>();
    for (const name of extractedEntities) {
      let entity = this.graphRAG.getEntityByName(name);
      if (!entity) {
        entity = this.addEntity({
          name,
          type: 'extracted',
          metadata: { source: task.id },
        });
      }
      entityMap.set(name, entity);
    }

    // 创建关系（简单的共现关系）
    const entities = Array.from(entityMap.values());
    for (let i = 0; i < entities.length; i++) {
      for (let j = i + 1; j < entities.length; j++) {
        this.addRelation({
          source: entities[i].id,
          target: entities[j].id,
          type: 'co-occurrence',
          properties: { source: task.id },
        });
      }
    }
  }

  // ==================== 压缩和迁移 ====================

  /**
   * 压缩短期记忆到长期记忆
   */
  async compressToLongTerm(summary?: string): Promise<void> {
    const compressed = summary || this.shortTerm.compress();
    
    if (!compressed) {
      return;
    }

    const item: LongTermMemoryItem = {
      id: randomUUID(),
      timestamp: new Date(),
      type: 'conversation_summary',
      content: compressed,
      metadata: {
        compressed: true,
        originalCount: this.shortTerm.size,
      },
    };

    await this.storeToLongTerm(item);
    
    // 可选：清空短期记忆
    // this.shortTerm.clear();

    logger.info('MemoryManager', 'Short-term memory compressed to long-term');
    this.emit('memory:compressed', item);
  }

  /**
   * 构建增强上下文
   */
  async buildEnhancedContext(taskId: string, currentQuery: string): Promise<any> {
    // 获取短期记忆
    const recentSteps = this.shortTerm.getByTask(taskId).slice(-10);
    
    // 获取相关长期记忆
    const relevantMemories = await this.semanticSearch(currentQuery, 3);

    // 从图谱获取相关实体
    const entities = new Set<Entity>();
    for (const memory of relevantMemories) {
      const entity = this.graphRAG.getEntityByName(memory.content.substring(0, 50));
      if (entity) {
        entities.add(entity);
      }
    }

    return {
      recentContext: recentSteps.map(s => ({
        type: s.type,
        content: s.content,
        timestamp: s.timestamp,
      })),
      relevantHistory: relevantMemories.map(m => ({
        content: m.content,
        timestamp: m.timestamp,
        type: m.type,
      })),
      relatedEntities: Array.from(entities).map(e => ({
        name: e.name,
        type: e.type,
      })),
      currentQuery,
    };
  }

  // ==================== 统计和导出 ====================

  /**
   * 获取统计信息
   */
  async getStats(): Promise<{
    shortTerm: ReturnType<ShortTermMemory['getStats']>;
    longTerm: Awaited<ReturnType<LongTermMemory['getStats']>>;
    graph: ReturnType<TemporalGraphRAG['getStats']>;
  }> {
    return {
      shortTerm: this.shortTerm.getStats(),
      longTerm: await this.longTerm.getStats(),
      graph: this.graphRAG.getStats(),
    };
  }

  /**
   * 导出所有记忆
   */
  async exportAll(): Promise<{
    shortTerm: string;
    longTerm: string;
    graph: string;
  }> {
    return {
      shortTerm: this.shortTerm.toJSON(),
      longTerm: await this.longTerm.exportToJSON(),
      graph: this.graphRAG.toJSON(),
    };
  }

  /**
   * 清空所有记忆
   */
  async clearAll(): Promise<void> {
    this.shortTerm.clear();
    await this.longTerm.clear();
    this.graphRAG.clear();
    this.taskContexts.clear();
    
    logger.info('MemoryManager', 'All memories cleared');
    this.emit('memory:all-cleared');
  }

  // ==================== 配置管理 ====================

  /**
   * 更新配置
   */
  updateConfig(config: Partial<MemoryManagerConfig>): void {
    this.config = { ...this.config, ...config };
    this.emit('config:updated', this.config);
  }

  /**
   * 获取配置
   */
  getConfig(): MemoryManagerConfig {
    return { ...this.config };
  }

  // ==================== Getter ====================

  getShortTermMemory(): ShortTermMemory {
    return this.shortTerm;
  }

  getLongTermMemory(): LongTermMemory {
    return this.longTerm;
  }

  getGraphRAG(): TemporalGraphRAG {
    return this.graphRAG;
  }
}

// 导出单例
export const memoryManager = new MemoryManager();
