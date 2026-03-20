/**
 * StepBranchManager - 步骤分支管理器
 * 支持CoT的分支探索和回溯机制
 */

import { EventEmitter } from 'events';
import { randomUUID } from 'crypto';
import { CoTStep, CoTBranch, ChainOfThought, CoTStepType } from './types';
import { CoTEngine } from './cot-engine';
import { logger } from '../utils/logger';

export interface BranchComparison {
  branches: string[];
  scores: Map<string, number>;
  bestBranchId: string;
  differences: Map<string, string[]>;
}

export class StepBranchManager extends EventEmitter {
  private branches: Map<string, CoTBranch> = new Map();
  private engine: CoTEngine;

  constructor(engine: CoTEngine) {
    super();
    this.engine = engine;
  }

  /**
   * 从某一步创建分支（探索不同路径）
   */
  createBranch(fromStepId: string, reason: string, parentBranchId?: string): CoTBranch {
    const branchId = randomUUID();
    
    const branch: CoTBranch = {
      id: branchId,
      parentBranchId,
      forkStepId: fromStepId,
      steps: [],
      status: 'active',
    };

    this.branches.set(branchId, branch);

    logger.info('StepBranchManager', `Branch ${branchId} created from step ${fromStepId}`, { reason });
    this.emit('branch:created', { branchId, fromStepId, reason });

    return branch;
  }

  /**
   * 从思维链创建分支
   */
  createBranchFromChain(chainId: string, fromStepId: string, reason: string): CoTBranch | null {
    const chain = this.engine.getChain(chainId);
    if (!chain) {
      logger.warn('StepBranchManager', `Chain ${chainId} not found`);
      return null;
    }

    // 找到分叉点之前的所有步骤
    const forkStepIndex = chain.steps.findIndex(s => s.id === fromStepId);
    if (forkStepIndex < 0) {
      logger.warn('StepBranchManager', `Step ${fromStepId} not found in chain ${chainId}`);
      return null;
    }

    // 创建分支，复制分叉点之前的步骤
    const branch = this.createBranch(fromStepId, reason);
    
    // 复制分叉点之前的步骤到分支
    for (let i = 0; i <= forkStepIndex; i++) {
      const step = chain.steps[i];
      branch.steps.push({ ...step });
    }

    return branch;
  }

  /**
   * 获取分支
   */
  getBranch(branchId: string): CoTBranch | undefined {
    return this.branches.get(branchId);
  }

  /**
   * 切换分支
   */
  switchBranch(branchId: string): boolean {
    const branch = this.branches.get(branchId);
    if (!branch) {
      logger.warn('StepBranchManager', `Branch ${branchId} not found`);
      return false;
    }

    // 将所有其他分支设为非活动
    for (const [id, b] of this.branches) {
      if (id !== branchId && b.status === 'active') {
        b.status = 'abandoned';
      }
    }

    branch.status = 'active';
    
    logger.info('StepBranchManager', `Switched to branch ${branchId}`);
    this.emit('branch:switched', { branchId });

    return true;
  }

  /**
   * 合并分支（选择最优路径）
   */
  mergeBranch(branchId: string, targetBranchId: string): boolean {
    const branch = this.branches.get(branchId);
    const targetBranch = this.branches.get(targetBranchId);

    if (!branch || !targetBranch) {
      logger.warn('StepBranchManager', `Branch not found for merge: ${branchId} -> ${targetBranchId}`);
      return false;
    }

    // 将源分支的步骤合并到目标分支
    // 找到分叉点
    const forkIndex = targetBranch.steps.findIndex(s => s.id === branch.forkStepId);
    if (forkIndex < 0) {
      logger.warn('StepBranchManager', `Fork step not found in target branch`);
      return false;
    }

    // 获取源分支分叉点之后的步骤
    const sourceForkIndex = branch.steps.findIndex(s => s.id === branch.forkStepId);
    const newSteps = branch.steps.slice(sourceForkIndex + 1);

    // 添加到目标分支
    targetBranch.steps.splice(forkIndex + 1, 0, ...newSteps);

    // 更新状态
    branch.status = 'merged';
    
    // 重新排序
    this.reorderSteps(targetBranch);

    logger.info('StepBranchManager', `Branch ${branchId} merged into ${targetBranchId}`);
    this.emit('branch:merged', { sourceBranchId: branchId, targetBranchId });

    return true;
  }

  /**
   * 重新排序步骤
   */
  private reorderSteps(branch: CoTBranch): void {
    branch.steps.forEach((step, index) => {
      step.order = index;
    });
  }

  /**
   * 比较分支结果
   */
  compareBranches(branchIds: string[]): BranchComparison {
    const branches: CoTBranch[] = [];
    const scores = new Map<string, number>();
    const differences = new Map<string, string[]>();

    // 收集分支
    for (const id of branchIds) {
      const branch = this.branches.get(id);
      if (branch) {
        branches.push(branch);
        scores.set(id, this.calculateBranchScore(branch));
      }
    }

    // 找出最佳分支
    let bestBranchId = branchIds[0];
    let bestScore = scores.get(bestBranchId) || 0;

    for (const [id, score] of scores) {
      if (score > bestScore) {
        bestScore = score;
        bestBranchId = id;
      }
    }

    // 计算差异
    for (const branch of branches) {
      const diff = this.calculateDifferences(branch, this.branches.get(bestBranchId)!);
      differences.set(branch.id, diff);
    }

    return {
      branches: branchIds,
      scores,
      bestBranchId,
      differences,
    };
  }

  /**
   * 计算分支评分
   */
  private calculateBranchScore(branch: CoTBranch): number {
    let score = 0;

    for (const step of branch.steps) {
      // 完成的步骤加分
      if (step.status === 'completed') {
        score += 10;
      }

      // 高置信度加分
      if (step.metadata?.confidence) {
        score += step.metadata.confidence * 10;
      }

      // 失败的步骤减分
      if (step.status === 'failed') {
        score -= 20;
      }
    }

    // 步骤数适中的加分（避免过短或过长的分支）
    const optimalLength = 5;
    const lengthDiff = Math.abs(branch.steps.length - optimalLength);
    score -= lengthDiff * 2;

    return score;
  }

  /**
   * 计算两个分支的差异
   */
  private calculateDifferences(branch1: CoTBranch, branch2: CoTBranch): string[] {
    const differences: string[] = [];

    // 找到分叉点
    const forkIndex1 = branch1.steps.findIndex(s => s.id === branch1.forkStepId);
    const forkIndex2 = branch2.steps.findIndex(s => s.id === branch2.forkStepId);

    // 比较分叉点之后的步骤
    const steps1 = branch1.steps.slice(forkIndex1 + 1);
    const steps2 = branch2.steps.slice(forkIndex2 + 1);

    const maxLen = Math.max(steps1.length, steps2.length);

    for (let i = 0; i < maxLen; i++) {
      const step1 = steps1[i];
      const step2 = steps2[i];

      if (!step1 || !step2) {
        differences.push(`Step ${i}: 长度不同`);
      } else if (step1.type !== step2.type) {
        differences.push(`Step ${i}: 类型不同 (${step1.type} vs ${step2.type})`);
      } else if (step1.content !== step2.content) {
        differences.push(`Step ${i}: 内容不同`);
      }
    }

    return differences;
  }

  /**
   * 自动选择最优分支
   */
  selectBestBranch(branches: CoTBranch[]): CoTBranch | null {
    if (branches.length === 0) {
      return null;
    }

    let bestBranch = branches[0];
    let bestScore = this.calculateBranchScore(bestBranch);

    for (const branch of branches.slice(1)) {
      const score = this.calculateBranchScore(branch);
      if (score > bestScore) {
        bestScore = score;
        bestBranch = branch;
      }
    }

    return bestBranch;
  }

  /**
   * 放弃分支
   */
  abandonBranch(branchId: string): boolean {
    const branch = this.branches.get(branchId);
    if (!branch) {
      return false;
    }

    branch.status = 'abandoned';
    
    logger.info('StepBranchManager', `Branch ${branchId} abandoned`);
    this.emit('branch:abandoned', { branchId });

    return true;
  }

  /**
   * 获取所有活动分支
   */
  getActiveBranches(): CoTBranch[] {
    return Array.from(this.branches.values()).filter(b => b.status === 'active');
  }

  /**
   * 获取分支的所有子分支
   */
  getChildBranches(parentBranchId: string): CoTBranch[] {
    return Array.from(this.branches.values()).filter(b => b.parentBranchId === parentBranchId);
  }

  /**
   * 在分支中添加步骤
   */
  addStepToBranch(branchId: string, step: CoTStep): boolean {
    const branch = this.branches.get(branchId);
    if (!branch) {
      return false;
    }

    step.order = branch.steps.length;
    branch.steps.push(step);

    this.emit('branch:stepAdded', { branchId, step });

    return true;
  }

  /**
   * 获取分支的完整路径（从根到当前）
   */
  getBranchPath(branchId: string): CoTStep[] {
    const branch = this.branches.get(branchId);
    if (!branch) {
      return [];
    }

    const path: CoTStep[] = [...branch.steps];
    
    // 如果有父分支，递归获取父分支的路径
    if (branch.parentBranchId) {
      const parentPath = this.getBranchPath(branch.parentBranchId);
      // 合并路径（避免重复的分叉点步骤）
      return [...parentPath, ...path.slice(1)];
    }

    return path;
  }

  /**
   * 清理已合并或放弃的分支
   */
  cleanup(): void {
    const toDelete: string[] = [];

    for (const [id, branch] of this.branches) {
      if (branch.status === 'merged' || branch.status === 'abandoned') {
        toDelete.push(id);
      }
    }

    for (const id of toDelete) {
      this.branches.delete(id);
    }

    if (toDelete.length > 0) {
      logger.info('StepBranchManager', `Cleaned up ${toDelete.length} branches`);
    }
  }

  /**
   * 获取分支数量
   */
  get count(): number {
    return this.branches.size;
  }
}

// 导出单例
export const stepBranchManager = new StepBranchManager(new CoTEngine());
