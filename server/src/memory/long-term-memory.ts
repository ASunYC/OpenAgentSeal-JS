/**
 * LongTermMemory - 长期记忆
 * SQLite数据库存储 + 向量索引
 * 历史对话向量化存储、用户画像结构化存储、记忆压缩与摘要生成
 */

import { EventEmitter } from 'events';
import { randomUUID } from 'crypto';
import { LongTermMemoryItem, MemoryItemType, MemoryQueryResult, VectorSearchConfig } from './types';
import { logger } from '../utils/logger';

// 模拟向量嵌入（实际项目中应使用真实的嵌入模型）
function generateMockEmbedding(text: string, dimension: number = 384): number[] {
  // 使用简单的哈希生成伪随机但确定的向量
  const embedding: number[] = [];
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) - hash) + text.charCodeAt(i);
    hash = hash & hash;
  }
  
  for (let i = 0; i < dimension; i++) {
    // 生成 -1 到 1 之间的值
    const value = Math.sin(hash + i * 0.1) * Math.cos(hash + i * 0.05);
    embedding.push(value);
  }
  
  // 归一化
  const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
  return embedding.map(val => val / magnitude);
}

// 计算余弦相似度
function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error('Vectors must have the same dimension');
  }
  
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  
  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

export interface LongTermMemoryConfig {
  dbPath: string;
  vectorSearch: VectorSearchConfig;
  maxItems: number; // 最大条目数
  compressionEnabled: boolean;
}

export class LongTermMemory extends EventEmitter {
  private memory: Map<string, LongTermMemoryItem> = new Map();
  private config: LongTermMemoryConfig;
  private initialized: boolean = false;

  constructor(config?: Partial<LongTermMemoryConfig>) {
    super();
    this.config = {
      dbPath: './data/memory.db',
      vectorSearch: {
        enabled: true,
        dimension: 384,
        similarityThreshold: 0.7,
        topK: 5,
      },
      maxItems: 10000,
      compressionEnabled: true,
      ...config,
    };
  }

  /**
   * 初始化数据库
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    // 在实际项目中，这里应该初始化 SQLite 数据库
    // 包括创建表、索引等
    
    logger.info('LongTermMemory', 'Initialized', { dbPath: this.config.dbPath });
    this.initialized = true;
    this.emit('initialized');
  }

  /**
   * 存储记忆项
   */
  async store(item: LongTermMemoryItem): Promise<void> {
    if (!this.initialized) {
      await this.initialize();
    }

    // 生成向量嵌入
    if (this.config.vectorSearch.enabled && !item.embedding) {
      item.embedding = generateMockEmbedding(
        item.content,
        this.config.vectorSearch.dimension
      );
    }

    this.memory.set(item.id, item);

    // 触发存储事件
    this.emit('item:stored', item);

    // 检查是否需要清理
    this.cleanup();

    logger.debug('LongTermMemory', `Item ${item.id} stored`, { type: item.type });
  }

  /**
   * 批量存储
   */
  async storeBatch(items: LongTermMemoryItem[]): Promise<void> {
    for (const item of items) {
      await this.store(item);
    }

    logger.info('LongTermMemory', `${items.length} items stored`);
  }

  /**
   * 根据ID获取
   */
  async getById(id: string): Promise<LongTermMemoryItem | null> {
    return this.memory.get(id) || null;
  }

  /**
   * 根据类型获取
   */
  async getByType(type: MemoryItemType, limit: number = 100): Promise<LongTermMemoryItem[]> {
    const items = Array.from(this.memory.values())
      .filter(item => item.type === type)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limit);
    
    return items;
  }

  /**
   * 文本搜索（简单匹配）
   */
  async search(query: string, limit: number = 10): Promise<MemoryQueryResult> {
    const lowerQuery = query.toLowerCase();
    const items = Array.from(this.memory.values())
      .filter(item => item.content.toLowerCase().includes(lowerQuery))
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limit);

    return {
      items,
      total: items.length,
      query,
    };
  }

  /**
   * 向量搜索
   */
  async searchByEmbedding(
    embedding: number[],
    limit: number = 5
  ): Promise<LongTermMemoryItem[]> {
    if (!this.config.vectorSearch.enabled) {
      logger.warn('LongTermMemory', 'Vector search is disabled');
      return [];
    }

    const results: { item: LongTermMemoryItem; similarity: number }[] = [];

    for (const item of this.memory.values()) {
      if (item.embedding) {
        const similarity = cosineSimilarity(embedding, item.embedding);
        if (similarity >= this.config.vectorSearch.similarityThreshold) {
          results.push({ item, similarity });
        }
      }
    }

    // 按相似度排序
    results.sort((a, b) => b.similarity - a.similarity);

    return results.slice(0, limit).map(r => r.item);
  }

  /**
   * 语义搜索（文本 -> 向量 -> 搜索）
   */
  async semanticSearch(query: string, limit: number = 5): Promise<MemoryQueryResult> {
    if (!this.config.vectorSearch.enabled) {
      // 回退到文本搜索
      return this.search(query, limit);
    }

    const queryEmbedding = generateMockEmbedding(
      query,
      this.config.vectorSearch.dimension
    );

    const items = await this.searchByEmbedding(queryEmbedding, limit);

    return {
      items,
      total: items.length,
      query,
    };
  }

  /**
   * 根据时间范围获取
   */
  async getByTimeRange(
    start: Date,
    end: Date,
    limit: number = 100
  ): Promise<LongTermMemoryItem[]> {
    const items = Array.from(this.memory.values())
      .filter(item => item.timestamp >= start && item.timestamp <= end)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limit);
    
    return items;
  }

  /**
   * 删除记忆项
   */
  async delete(id: string): Promise<boolean> {
    const existed = this.memory.has(id);
    this.memory.delete(id);
    
    if (existed) {
      this.emit('item:deleted', { id });
      logger.debug('LongTermMemory', `Item ${id} deleted`);
    }
    
    return existed;
  }

  /**
   * 批量删除
   */
  async deleteBatch(ids: string[]): Promise<number> {
    let count = 0;
    for (const id of ids) {
      if (await this.delete(id)) {
        count++;
      }
    }
    return count;
  }

  /**
   * 清空所有记忆
   */
  async clear(): Promise<void> {
    const count = this.memory.size;
    this.memory.clear();
    this.emit('memory:cleared', { count });
    logger.info('LongTermMemory', `Cleared ${count} items`);
  }

  /**
   * 清理过期和超出限制的记忆
   */
  private cleanup(): void {
    // 如果超出最大条目数，删除最旧的
    if (this.memory.size > this.config.maxItems) {
      const sortedItems = Array.from(this.memory.entries())
        .sort((a, b) => a[1].timestamp.getTime() - b[1].timestamp.getTime());
      
      const toDelete = sortedItems.slice(0, this.memory.size - this.config.maxItems);
      for (const [id] of toDelete) {
        this.memory.delete(id);
      }
      
      logger.debug('LongTermMemory', `Cleaned up ${toDelete.length} old items`);
    }
  }

  /**
   * 生成摘要
   */
  async generateSummary(items: LongTermMemoryItem[]): Promise<string> {
    if (items.length === 0) {
      return '';
    }

    // 按类型分组
    const byType: Record<string, LongTermMemoryItem[]> = {};
    for (const item of items) {
      if (!byType[item.type]) {
        byType[item.type] = [];
      }
      byType[item.type].push(item);
    }

    const parts: string[] = [];
    parts.push(`总结了 ${items.length} 条记忆:`);

    for (const [type, typeItems] of Object.entries(byType)) {
      parts.push(`- ${type}: ${typeItems.length} 条`);
    }

    return parts.join('\n');
  }

  /**
   * 获取所有记忆
   */
  async getAll(): Promise<LongTermMemoryItem[]> {
    return Array.from(this.memory.values());
  }

  /**
   * 获取记忆数量
   */
  get size(): number {
    return this.memory.size;
  }

  /**
   * 获取统计信息
   */
  async getStats(): Promise<{
    total: number;
    byType: Record<string, number>;
    oldestTimestamp: Date | null;
    newestTimestamp: Date | null;
    vectorEnabled: boolean;
  }> {
    const byType: Record<string, number> = {};
    let oldestTimestamp: Date | null = null;
    let newestTimestamp: Date | null = null;

    for (const item of this.memory.values()) {
      // 按类型统计
      byType[item.type] = (byType[item.type] || 0) + 1;

      // 更新时间范围
      if (!oldestTimestamp || item.timestamp < oldestTimestamp) {
        oldestTimestamp = item.timestamp;
      }
      if (!newestTimestamp || item.timestamp > newestTimestamp) {
        newestTimestamp = item.timestamp;
      }
    }

    return {
      total: this.memory.size,
      byType,
      oldestTimestamp,
      newestTimestamp,
      vectorEnabled: this.config.vectorSearch.enabled,
    };
  }

  /**
   * 导出为JSON
   */
  async exportToJSON(): Promise<string> {
    const items = await this.getAll();
    return JSON.stringify(items, null, 2);
  }

  /**
   * 从JSON导入
   */
  async importFromJSON(json: string): Promise<number> {
    try {
      const items = JSON.parse(json) as LongTermMemoryItem[];
      
      for (const item of items) {
        // 转换日期字符串为Date对象
        item.timestamp = new Date(item.timestamp);
        await this.store(item);
      }
      
      logger.info('LongTermMemory', `Imported ${items.length} items`);
      this.emit('memory:imported', { count: items.length });
      
      return items.length;
    } catch (error) {
      logger.error('LongTermMemory', 'Failed to import from JSON', error as Error);
      throw error;
    }
  }

  /**
   * 更新配置
   */
  updateConfig(config: Partial<LongTermMemoryConfig>): void {
    this.config = { ...this.config, ...config };
    this.emit('config:updated', this.config);
  }

  /**
   * 获取配置
   */
  getConfig(): LongTermMemoryConfig {
    return { ...this.config };
  }
}

// 导出单例
export const longTermMemory = new LongTermMemory();
