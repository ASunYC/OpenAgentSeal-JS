/**
 * TemporalGraphRAG - 时序Graph RAG
 * 知识图谱构建（实体-关系-时间戳）
 * 时序感知检索、多跳推理支持
 */

import { EventEmitter } from 'events';
import { randomUUID } from 'crypto';
import { Entity, Relation, GraphQueryResult } from './types';
import { logger } from '../utils/logger';

export interface TemporalQueryOptions {
  entities?: string[]; // 实体名称列表
  entityIds?: string[]; // 实体ID列表
  timeRange?: [Date, Date]; // 时间范围
  relationTypes?: string[]; // 关系类型过滤
  maxHops?: number; // 最大跳数
  limit?: number; // 结果限制
}

export interface ReasoningPath {
  path: Relation[];
  startEntity: Entity;
  endEntity: Entity;
  confidence: number;
  timestamp: Date;
}

export class TemporalGraphRAG extends EventEmitter {
  private entities: Map<string, Entity> = new Map(); // ID -> Entity
  private entityNameIndex: Map<string, string> = new Map(); // name -> ID
  private relations: Relation[] = [];
  private adjacencyList: Map<string, string[]> = new Map(); // entityId -> [relationIds]

  constructor() {
    super();
  }

  /**
   * 添加实体
   */
  addEntity(entity: Omit<Entity, 'id' | 'createdAt' | 'updatedAt'>): Entity {
    const id = randomUUID();
    const now = new Date();
    
    const newEntity: Entity = {
      ...entity,
      id,
      createdAt: now,
      updatedAt: now,
    };

    this.entities.set(id, newEntity);
    this.entityNameIndex.set(entity.name, id);
    this.adjacencyList.set(id, []);

    this.emit('entity:added', newEntity);
    logger.debug('TemporalGraphRAG', `Entity ${entity.name} added`, { id });

    return newEntity;
  }

  /**
   * 获取实体
   */
  getEntity(id: string): Entity | undefined {
    return this.entities.get(id);
  }

  /**
   * 根据名称获取实体
   */
  getEntityByName(name: string): Entity | undefined {
    const id = this.entityNameIndex.get(name);
    return id ? this.entities.get(id) : undefined;
  }

  /**
   * 更新实体
   */
  updateEntity(id: string, updates: Partial<Entity>): Entity | null {
    const entity = this.entities.get(id);
    if (!entity) {
      return null;
    }

    const updatedEntity: Entity = {
      ...entity,
      ...updates,
      id, // 保持ID不变
      updatedAt: new Date(),
    };

    this.entities.set(id, updatedEntity);

    // 更新名称索引
    if (updates.name && updates.name !== entity.name) {
      this.entityNameIndex.delete(entity.name);
      this.entityNameIndex.set(updates.name, id);
    }

    this.emit('entity:updated', updatedEntity);
    return updatedEntity;
  }

  /**
   * 删除实体
   */
  deleteEntity(id: string): boolean {
    const entity = this.entities.get(id);
    if (!entity) {
      return false;
    }

    // 删除相关关系
    this.relations = this.relations.filter(r => r.source !== id && r.target !== id);
    
    // 更新邻接表
    this.adjacencyList.delete(id);
    for (const [entityId, relationIds] of this.adjacencyList) {
      this.adjacencyList.set(
        entityId,
        relationIds.filter(rid => {
          const relation = this.relations.find(r => r.id === rid);
          return relation && relation.target !== id;
        })
      );
    }

    // 删除实体
    this.entities.delete(id);
    this.entityNameIndex.delete(entity.name);

    this.emit('entity:deleted', { id });
    logger.debug('TemporalGraphRAG', `Entity ${entity.name} deleted`);

    return true;
  }

  /**
   * 添加关系
   */
  addRelation(relation: Omit<Relation, 'id' | 'timestamp'>): Relation {
    const id = randomUUID();
    
    const newRelation: Relation = {
      ...relation,
      id,
      timestamp: new Date(),
    };

    this.relations.push(newRelation);
    
    // 更新邻接表
    const adjList = this.adjacencyList.get(relation.source) || [];
    adjList.push(id);
    this.adjacencyList.set(relation.source, adjList);

    this.emit('relation:added', newRelation);
    logger.debug('TemporalGraphRAG', `Relation ${relation.type} added`, { id });

    return newRelation;
  }

  /**
   * 获取关系
   */
  getRelation(id: string): Relation | undefined {
    return this.relations.find(r => r.id === id);
  }

  /**
   * 获取实体的所有关系
   */
  getEntityRelations(entityId: string): Relation[] {
    return this.relations.filter(
      r => r.source === entityId || r.target === entityId
    );
  }

  /**
   * 获取实体的出边关系
   */
  getOutgoingRelations(entityId: string): Relation[] {
    return this.relations.filter(r => r.source === entityId);
  }

  /**
   * 获取实体的入边关系
   */
  getIncomingRelations(entityId: string): Relation[] {
    return this.relations.filter(r => r.target === entityId);
  }

  /**
   * 删除关系
   */
  deleteRelation(id: string): boolean {
    const index = this.relations.findIndex(r => r.id === id);
    if (index === -1) {
      return false;
    }

    const relation = this.relations[index];
    this.relations.splice(index, 1);

    // 更新邻接表
    const adjList = this.adjacencyList.get(relation.source) || [];
    this.adjacencyList.set(
      relation.source,
      adjList.filter(rid => rid !== id)
    );

    this.emit('relation:deleted', { id });
    return true;
  }

  /**
   * 查询图谱
   */
  query(options: TemporalQueryOptions): GraphQueryResult {
    const {
      entities,
      entityIds,
      timeRange,
      relationTypes,
      maxHops = 2,
      limit = 100,
    } = options;

    let resultEntities = new Set<Entity>();
    let resultRelations: Relation[] = [];
    let paths: Relation[][] = [];

    // 从实体名称获取ID
    let startEntityIds: string[] = [];
    if (entityIds) {
      startEntityIds = entityIds;
    } else if (entities) {
      startEntityIds = entities
        .map(name => this.entityNameIndex.get(name))
        .filter((id): id is string => id !== undefined);
    }

    // 如果没有指定实体，返回空结果
    if (startEntityIds.length === 0) {
      return { entities: [], relations: [], paths: [] };
    }

    // BFS遍历
    const visited = new Set<string>();
    const queue: { entityId: string; hops: number; path: Relation[] }[] = 
      startEntityIds.map(id => ({ entityId: id, hops: 0, path: [] }));

    while (queue.length > 0 && resultEntities.size < limit) {
      const { entityId, hops, path } = queue.shift()!;

      if (visited.has(entityId) || hops > maxHops) {
        continue;
      }

      visited.add(entityId);
      const entity = this.entities.get(entityId);
      if (entity) {
        resultEntities.add(entity);
      }

      // 记录路径
      if (path.length > 0) {
        paths.push(path);
      }

      // 获取相邻实体
      const relations = this.getOutgoingRelations(entityId);
      for (const relation of relations) {
        // 时间过滤
        if (timeRange && 
            (relation.timestamp < timeRange[0] || relation.timestamp > timeRange[1])) {
          continue;
        }

        // 关系类型过滤
        if (relationTypes && !relationTypes.includes(relation.type)) {
          continue;
        }

        resultRelations.push(relation);

        // 继续遍历
        if (hops < maxHops) {
          queue.push({
            entityId: relation.target,
            hops: hops + 1,
            path: [...path, relation],
          });
        }
      }
    }

    return {
      entities: Array.from(resultEntities),
      relations: resultRelations,
      paths,
    };
  }

  /**
   * 多跳推理（查找两个实体之间的关系路径）
   */
  reason(startEntityId: string, targetEntityId: string, maxHops: number = 3): Relation[][] {
    const paths: Relation[][] = [];
    const visited = new Set<string>();

    const dfs = (currentId: string, targetId: string, currentPath: Relation[], hops: number) => {
      if (hops > maxHops) {
        return;
      }

      if (currentId === targetId && currentPath.length > 0) {
        paths.push([...currentPath]);
        return;
      }

      if (visited.has(currentId)) {
        return;
      }

      visited.add(currentId);

      const relations = this.getOutgoingRelations(currentId);
      for (const relation of relations) {
        currentPath.push(relation);
        dfs(relation.target, targetId, currentPath, hops + 1);
        currentPath.pop();
      }

      visited.delete(currentId);
    };

    dfs(startEntityId, targetEntityId, [], 0);

    // 按路径长度排序
    paths.sort((a, b) => a.length - b.length);

    return paths;
  }

  /**
   * 基于名称的多跳推理
   */
  reasonByName(startName: string, targetName: string, maxHops: number = 3): ReasoningPath[] {
    const startEntity = this.getEntityByName(startName);
    const targetEntity = this.getEntityByName(targetName);

    if (!startEntity || !targetEntity) {
      return [];
    }

    const paths = this.reason(startEntity.id, targetEntity.id, maxHops);

    return paths.map(path => ({
      path,
      startEntity,
      endEntity: targetEntity,
      confidence: this.calculatePathConfidence(path),
      timestamp: path.length > 0 ? path[path.length - 1].timestamp : new Date(),
    }));
  }

  /**
   * 计算路径置信度
   */
  private calculatePathConfidence(path: Relation[]): number {
    if (path.length === 0) {
      return 0;
    }

    // 基于路径长度和关系属性计算置信度
    let confidence = 1.0;

    // 路径越长，置信度越低
    confidence *= Math.pow(0.9, path.length - 1);

    // 考虑关系的时间新鲜度
    const now = Date.now();
    for (const relation of path) {
      const age = now - relation.timestamp.getTime();
      const ageInDays = age / (1000 * 60 * 60 * 24);
      
      // 关系越旧，置信度越低
      if (ageInDays > 30) {
        confidence *= 0.95;
      }
    }

    return confidence;
  }

  /**
   * 查找相似实体（基于共同关系）
   */
  findSimilarEntities(entityId: string, limit: number = 5): { entity: Entity; similarity: number }[] {
    const entity = this.entities.get(entityId);
    if (!entity) {
      return [];
    }

    const entityRelations = this.getEntityRelations(entityId);
    const relationTypes = new Set(entityRelations.map(r => r.type));

    const similarities: { entity: Entity; similarity: number }[] = [];

    for (const [id, otherEntity] of this.entities) {
      if (id === entityId) {
        continue;
      }

      const otherRelations = this.getEntityRelations(id);
      const otherTypes = new Set(otherRelations.map(r => r.type));

      // 计算Jaccard相似度
      const intersection = new Set([...relationTypes].filter(x => otherTypes.has(x)));
      const union = new Set([...relationTypes, ...otherTypes]);
      const similarity = intersection.size / union.size;

      if (similarity > 0) {
        similarities.push({ entity: otherEntity, similarity });
      }
    }

    // 按相似度排序
    similarities.sort((a, b) => b.similarity - a.similarity);

    return similarities.slice(0, limit);
  }

  /**
   * 获取时间线（按时间排序的关系）
   */
  getTimeline(entityId?: string, limit: number = 100): Relation[] {
    let relations = this.relations;

    if (entityId) {
      relations = this.getEntityRelations(entityId);
    }

    return relations
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limit);
  }

  /**
   * 获取图谱统计
   */
  getStats(): {
    entityCount: number;
    relationCount: number;
    entityTypes: Record<string, number>;
    relationTypes: Record<string, number>;
    oldestRelation: Date | null;
    newestRelation: Date | null;
  } {
    const entityTypes: Record<string, number> = {};
    const relationTypes: Record<string, number> = {};

    for (const entity of this.entities.values()) {
      entityTypes[entity.type] = (entityTypes[entity.type] || 0) + 1;
    }

    let oldestRelation: Date | null = null;
    let newestRelation: Date | null = null;

    for (const relation of this.relations) {
      relationTypes[relation.type] = (relationTypes[relation.type] || 0) + 1;

      if (!oldestRelation || relation.timestamp < oldestRelation) {
        oldestRelation = relation.timestamp;
      }
      if (!newestRelation || relation.timestamp > newestRelation) {
        newestRelation = relation.timestamp;
      }
    }

    return {
      entityCount: this.entities.size,
      relationCount: this.relations.length,
      entityTypes,
      relationTypes,
      oldestRelation,
      newestRelation,
    };
  }

  /**
   * 清空图谱
   */
  clear(): void {
    const entityCount = this.entities.size;
    const relationCount = this.relations.length;

    this.entities.clear();
    this.entityNameIndex.clear();
    this.relations = [];
    this.adjacencyList.clear();

    this.emit('graph:cleared', { entityCount, relationCount });
    logger.info('TemporalGraphRAG', `Cleared ${entityCount} entities and ${relationCount} relations`);
  }

  /**
   * 导出为JSON
   */
  toJSON(): string {
    return JSON.stringify({
      entities: Array.from(this.entities.values()),
      relations: this.relations,
    }, null, 2);
  }

  /**
   * 从JSON导入
   */
  fromJSON(json: string): void {
    try {
      const data = JSON.parse(json);
      
      // 导入实体
      for (const entity of data.entities || []) {
        entity.createdAt = new Date(entity.createdAt);
        entity.updatedAt = new Date(entity.updatedAt);
        this.entities.set(entity.id, entity);
        this.entityNameIndex.set(entity.name, entity.id);
        this.adjacencyList.set(entity.id, []);
      }

      // 导入关系
      for (const relation of data.relations || []) {
        relation.timestamp = new Date(relation.timestamp);
        this.relations.push(relation);
        
        const adjList = this.adjacencyList.get(relation.source) || [];
        adjList.push(relation.id);
        this.adjacencyList.set(relation.source, adjList);
      }

      logger.info('TemporalGraphRAG', `Imported ${this.entities.size} entities and ${this.relations.length} relations`);
      this.emit('graph:imported', { 
        entityCount: this.entities.size, 
        relationCount: this.relations.length 
      });
    } catch (error) {
      logger.error('TemporalGraphRAG', 'Failed to import from JSON', error as Error);
      throw error;
    }
  }
}

// 导出单例
export const temporalGraphRAG = new TemporalGraphRAG();
