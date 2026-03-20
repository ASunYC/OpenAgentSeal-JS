/**
 * ShortTermMemory - 短期记忆
 * 窗口机制：保留最近N轮对话
 * 存储结构：对话文本 + CoT + 工具调用结果 + 中间状态
 */

import { EventEmitter } from 'events';
import { ShortTermMemoryItem, MemoryItemType, MemoryCompressionConfig } from './types';
import { logger } from '../utils/logger';

export interface ShortTermMemoryConfig {
  maxItems: number; // 最大条目数，默认100
  maxAge: number; // 最大存活时间（毫秒），默认1小时
  compression: MemoryCompressionConfig;
}

export class ShortTermMemory extends EventEmitter {
  private memory: ShortTermMemoryItem[] = [];
  private config: ShortTermMemoryConfig;

  constructor(config?: Partial<ShortTermMemoryConfig>) {
    super();
    this.config = {
      maxItems: 100,
      maxAge: 3600000, // 1小时
      compression: {
        enabled: true,
        threshold: 80,
        maxSummaryLength: 500,
      },
      ...config,
    };
  }

  /**
   * 添加记忆项
   */
  add(item: ShortTermMemoryItem): void {
    this.memory.push(item);

    // 触发添加事件
    this.emit('item:added', item);

    // 检查是否需要清理
    this.cleanup();

    // 检查是否需要压缩
    if (this.config.compression.enabled && this.memory.length >= this.config.compression.threshold) {
      this.compress();
    }

    logger.debug('ShortTermMemory', `Item ${item.id} added`, { type: item.type });
  }

  /**
   * 批量添加记忆项
   */
  addBatch(items: ShortTermMemoryItem[]): void {
    for (const item of items) {
      this.memory.push(item);
    }

    this.emit('items:added', items);
    this.cleanup();

    logger.info('ShortTermMemory', `${items.length} items added`);
  }

  /**
   * 获取最近的N条记忆
   */
  getRecent(n: number = 10): ShortTermMemoryItem[] {
    return this.memory.slice(-n);
  }

  /**
   * 根据任务ID获取记忆
   */
  getByTask(taskId: string): ShortTermMemoryItem[] {
    return this.memory.filter(item => item.metadata?.taskId === taskId);
  }

  /**
   * 根据类型获取记忆
   */
  getByType(type: MemoryItemType): ShortTermMemoryItem[] {
    return this.memory.filter(item => item.type === type);
  }

  /**
   * 根据时间范围获取记忆
   */
  getByTimeRange(start: Date, end: Date): ShortTermMemoryItem[] {
    return this.memory.filter(
      item => item.timestamp >= start && item.timestamp <= end
    );
  }

  /**
   * 搜索记忆（简单文本匹配）
   */
  search(keyword: string): ShortTermMemoryItem[] {
    const lowerKeyword = keyword.toLowerCase();
    return this.memory.filter(item =>
      item.content.toLowerCase().includes(lowerKeyword)
    );
  }

  /**
   * 获取所有记忆
   */
  getAll(): ShortTermMemoryItem[] {
    return [...this.memory];
  }

  /**
   * 清空记忆
   */
  clear(): void {
    const count = this.memory.length;
    this.memory = [];
    this.emit('memory:cleared', { count });
    logger.info('ShortTermMemory', `Cleared ${count} items`);
  }

  /**
   * 清理过期和超出限制的记忆
   */
  cleanup(): void {
    const now = Date.now();
    const maxAge = this.config.maxAge;

    // 移除过期的记忆
    const expiredCount = this.memory.filter(
      item => now - item.timestamp.getTime() > maxAge
    ).length;

    this.memory = this.memory.filter(
      item => now - item.timestamp.getTime() <= maxAge
    );

    // 如果仍然超出限制，移除最旧的
    if (this.memory.length > this.config.maxItems) {
      const toRemove = this.memory.length - this.config.maxItems;
      this.memory = this.memory.slice(toRemove);
    }

    if (expiredCount > 0) {
      logger.debug('ShortTermMemory', `Cleaned up ${expiredCount} expired items`);
    }
  }

  /**
   * 压缩记忆为摘要
   */
  compress(): string {
    if (this.memory.length === 0) {
      return '';
    }

    // 按任务分组
    const byTask = this.groupByTask();
    const summaries: string[] = [];

    for (const [taskId, items] of Object.entries(byTask)) {
      const summary = this.summarizeTask(taskId, items);
      summaries.push(summary);
    }

    const result = summaries.join('\n\n');

    // 触发压缩事件
    this.emit('memory:compressed', {
      originalCount: this.memory.length,
      summary: result,
    });

    logger.info('ShortTermMemory', `Compressed ${this.memory.length} items`);

    return result;
  }

  /**
   * 按任务分组
   */
  private groupByTask(): Record<string, ShortTermMemoryItem[]> {
    const groups: Record<string, ShortTermMemoryItem[]> = {};

    for (const item of this.memory) {
      const taskId = item.metadata?.taskId || 'unknown';
      if (!groups[taskId]) {
        groups[taskId] = [];
      }
      groups[taskId].push(item);
    }

    return groups;
  }

  /**
   * 总结任务
   */
  private summarizeTask(taskId: string, items: ShortTermMemoryItem[]): string {
    const thoughts = items.filter(i => i.type === 'thought');
    const actions = items.filter(i => i.type === 'action');
    const conclusions = items.filter(i => i.type === 'conclusion');

    const parts: string[] = [];
    parts.push(`任务 ${taskId}:`);

    if (thoughts.length > 0) {
      parts.push(`- 进行了 ${thoughts.length} 次思考`);
    }

    if (actions.length > 0) {
      const toolNames = actions
        .map(a => a.metadata?.toolName)
        .filter(Boolean)
        .join(', ');
      parts.push(`- 执行了 ${actions.length} 个动作 (${toolNames})`);
    }

    if (conclusions.length > 0) {
      parts.push(`- 结论: ${conclusions[conclusions.length - 1].content.substring(0, 100)}...`);
    }

    return parts.join('\n');
  }

  /**
   * 获取记忆数量
   */
  get size(): number {
    return this.memory.length;
  }

  /**
   * 获取配置
   */
  getConfig(): ShortTermMemoryConfig {
    return { ...this.config };
  }

  /**
   * 更新配置
   */
  updateConfig(config: Partial<ShortTermMemoryConfig>): void {
    this.config = { ...this.config, ...config };
    this.emit('config:updated', this.config);
  }

  /**
   * 导出为JSON
   */
  toJSON(): string {
    return JSON.stringify(this.memory, null, 2);
  }

  /**
   * 从JSON导入
   */
  fromJSON(json: string): void {
    try {
      const items = JSON.parse(json) as ShortTermMemoryItem[];
      // 转换日期字符串为Date对象
      for (const item of items) {
        item.timestamp = new Date(item.timestamp);
      }
      this.memory = items;
      this.emit('memory:imported', { count: items.length });
      logger.info('ShortTermMemory', `Imported ${items.length} items`);
    } catch (error) {
      logger.error('ShortTermMemory', 'Failed to import from JSON', error as Error);
      throw error;
    }
  }

  /**
   * 获取统计信息
   */
  getStats(): {
    total: number;
    byType: Record<string, number>;
    byTask: Record<string, number>;
    oldestTimestamp: Date | null;
    newestTimestamp: Date | null;
  } {
    const byType: Record<string, number> = {};
    const byTask: Record<string, number> = {};

    for (const item of this.memory) {
      // 按类型统计
      byType[item.type] = (byType[item.type] || 0) + 1;

      // 按任务统计
      const taskId = item.metadata?.taskId || 'unknown';
      byTask[taskId] = (byTask[taskId] || 0) + 1;
    }

    const timestamps = this.memory.map(i => i.timestamp.getTime());
    const oldestTimestamp = timestamps.length > 0 ? new Date(Math.min(...timestamps)) : null;
    const newestTimestamp = timestamps.length > 0 ? new Date(Math.max(...timestamps)) : null;

    return {
      total: this.memory.length,
      byType,
      byTask,
      oldestTimestamp,
      newestTimestamp,
    };
  }
}

// 导出单例
export const shortTermMemory = new ShortTermMemory();
