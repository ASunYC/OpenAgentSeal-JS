/**
 * 记忆系统类型定义
 */

// 记忆项类型
export type MemoryItemType = 
  | 'message' 
  | 'thought' 
  | 'action' 
  | 'observation' 
  | 'tool_result' 
  | 'reflection' 
  | 'conclusion'
  | 'conversation_summary'
  | 'user_preference'
  | 'entity'
  | 'fact';

// 短期记忆项
export interface ShortTermMemoryItem {
  id: string;
  timestamp: Date;
  type: MemoryItemType;
  content: string;
  metadata?: Record<string, any>;
}

// 长期记忆项
export interface LongTermMemoryItem {
  id: string;
  timestamp: Date;
  type: MemoryItemType;
  content: string;
  embedding?: number[]; // 向量嵌入
  metadata?: Record<string, any>;
}

// 实体
export interface Entity {
  id: string;
  name: string;
  type: string;
  createdAt: Date;
  updatedAt: Date;
  metadata?: Record<string, any>;
}

// 关系
export interface Relation {
  id: string;
  source: string; // 源实体ID
  target: string; // 目标实体ID
  type: string;
  timestamp: Date;
  properties?: Record<string, any>;
}

// 查询结果
export interface MemoryQueryResult {
  items: LongTermMemoryItem[];
  total: number;
  query: string;
}

// 图查询结果
export interface GraphQueryResult {
  entities: Entity[];
  relations: Relation[];
  paths: Relation[][]; // 多跳路径
}

// 记忆上下文
export interface MemoryContext {
  shortTerm: ShortTermMemoryItem[];
  longTerm: LongTermMemoryItem[];
  relevantEntities?: Entity[];
}

// 记忆压缩配置
export interface MemoryCompressionConfig {
  enabled: boolean;
  threshold: number; // 触发压缩的阈值（条目数）
  maxSummaryLength: number; // 摘要最大长度
}

// 向量搜索配置
export interface VectorSearchConfig {
  enabled: boolean;
  dimension: number; // 向量维度
  similarityThreshold: number; // 相似度阈值
  topK: number; // 返回结果数
}
