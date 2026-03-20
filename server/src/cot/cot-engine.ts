/**
 * CoTEngine - 思维链引擎
 * 核心功能：创建和管理思维链，执行推理步骤
 */

import { EventEmitter } from 'events';
import { randomUUID } from 'crypto';
import {
  CoTStepType,
  CoTStepStatus,
  CoTStep,
  ChainOfThought,
  CoTBranch,
  StepContext,
  IteratorStatus,
  ExportFormat,
  CoTVisualization,
  VisualStep,
  VisualBranch,
  CoTStatistics,
} from './types';
import { Task } from '../core/task';
import { logger } from '../utils/logger';

export interface CoTEngineConfig {
  maxSteps?: number;
  enableReflection?: boolean;
  enableBranching?: boolean;
}

export class CoTEngine extends EventEmitter {
  private activeChains: Map<string, ChainOfThought> = new Map();
  private branches: Map<string, CoTBranch> = new Map();
  private config: CoTEngineConfig;

  constructor(config: CoTEngineConfig = {}) {
    super();
    this.config = {
      maxSteps: config.maxSteps || 50,
      enableReflection: config.enableReflection ?? true,
      enableBranching: config.enableBranching ?? false,
    };
  }

  /**
   * 创建新的思维链
   */
  createChain(task: Task, context: any = {}): ChainOfThought {
    const chain: ChainOfThought = {
      id: randomUUID(),
      taskId: task.id,
      steps: [],
      currentStep: -1,
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date(),
      maxSteps: this.config.maxSteps || 50,
      context: {
        ...context,
        task: task.payload,
      },
    };

    this.activeChains.set(chain.id, chain);
    
    logger.info('CoTEngine', `Chain ${chain.id} created for task ${task.id}`);
    this.emit('chain:created', chain);
    
    return chain;
  }

  /**
   * 获取思维链
   */
  getChain(chainId: string): ChainOfThought | undefined {
    return this.activeChains.get(chainId);
  }

  /**
   * 创建步骤
   */
  createStep(
    chainId: string,
    type: CoTStepType,
    content: string,
    reasoning: string = '',
    metadata?: CoTStep['metadata']
  ): CoTStep {
    const chain = this.activeChains.get(chainId);
    if (!chain) {
      throw new Error(`Chain ${chainId} not found`);
    }

    const step: CoTStep = {
      id: randomUUID(),
      taskId: chain.taskId,
      type,
      content,
      reasoning,
      timestamp: new Date(),
      order: chain.steps.length,
      status: 'pending',
      metadata,
    };

    chain.steps.push(step);
    chain.updatedAt = new Date();
    
    logger.debug('CoTEngine', `Step ${step.id} created in chain ${chainId}`, { type });
    this.emit('step:created', { chainId, step });
    
    return step;
  }

  /**
   * 执行下一步推理
   */
  async nextStep(chainId: string): Promise<CoTStep> {
    const chain = this.activeChains.get(chainId);
    if (!chain) {
      throw new Error(`Chain ${chainId} not found`);
    }

    if (chain.status === 'paused') {
      throw new Error(`Chain ${chainId} is paused`);
    }

    if (chain.status === 'completed' || chain.status === 'failed') {
      throw new Error(`Chain ${chainId} is already ${chain.status}`);
    }

    // 检查是否超过最大步骤数
    if (chain.steps.length >= chain.maxSteps) {
      chain.status = 'failed';
      this.emit('chain:failed', { chainId, reason: 'Max steps reached' });
      throw new Error(`Max steps (${chain.maxSteps}) reached`);
    }

    chain.currentStep++;
    const step = chain.steps[chain.currentStep];
    
    if (!step) {
      throw new Error(`Step ${chain.currentStep} not found in chain ${chainId}`);
    }

    // 执行步骤
    await this.executeStep(chainId, step);
    
    return step;
  }

  /**
   * 执行单个步骤
   */
  private async executeStep(chainId: string, step: CoTStep): Promise<void> {
    step.status = 'running';
    this.emit('step:started', { chainId, step });

    try {
      switch (step.type) {
        case CoTStepType.THOUGHT:
          await this.executeThoughtStep(chainId, step);
          break;
        case CoTStepType.ACTION:
          await this.executeActionStep(chainId, step);
          break;
        case CoTStepType.OBSERVATION:
          await this.executeObservationStep(chainId, step);
          break;
        case CoTStepType.REFLECTION:
          await this.executeReflectionStep(chainId, step);
          break;
        case CoTStepType.CONCLUSION:
          await this.executeConclusionStep(chainId, step);
          break;
        default:
          throw new Error(`Unknown step type: ${step.type}`);
      }

      step.status = 'completed';
      this.emit('step:completed', { chainId, step });
      
    } catch (error) {
      step.status = 'failed';
      this.emit('step:failed', { chainId, step, error });
      throw error;
    }
  }

  /**
   * 执行思考步骤
   */
  private async executeThoughtStep(chainId: string, step: CoTStep): Promise<void> {
    // 思考步骤主要是记录，实际思考内容由 LLM 生成
    logger.debug('CoTEngine', `Thought step ${step.id} executed`, { content: step.content });
  }

  /**
   * 执行动作步骤
   */
  private async executeActionStep(chainId: string, step: CoTStep): Promise<void> {
    // 动作步骤由外部处理（工具调用）
    // 这里触发事件，由监听者执行实际动作
    this.emit('step:action', { chainId, step });
    
    // 等待动作完成（通过事件）
    await this.waitForAction(chainId, step.id);
  }

  /**
   * 等待动作完成
   */
  private async waitForAction(chainId: string, stepId: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error(`Action step ${stepId} timeout`));
      }, 30000); // 30秒超时

      const onActionComplete = (data: { chainId: string; stepId: string; result: any }) => {
        if (data.chainId === chainId && data.stepId === stepId) {
          clearTimeout(timeout);
          this.off('action:complete', onActionComplete);
          resolve();
        }
      };

      this.on('action:complete', onActionComplete);
    });
  }

  /**
   * 标记动作完成
   */
  completeAction(chainId: string, stepId: string, result: any): void {
    this.emit('action:complete', { chainId, stepId, result });
  }

  /**
   * 执行观察步骤
   */
  private async executeObservationStep(chainId: string, step: CoTStep): Promise<void> {
    // 观察步骤记录工具执行结果
    logger.debug('CoTEngine', `Observation step ${step.id} executed`, { content: step.content });
  }

  /**
   * 执行反思步骤
   */
  private async executeReflectionStep(chainId: string, step: CoTStep): Promise<void> {
    // 反思步骤评估之前的推理
    logger.debug('CoTEngine', `Reflection step ${step.id} executed`, { content: step.content });
  }

  /**
   * 执行结论步骤
   */
  private async executeConclusionStep(chainId: string, step: CoTStep): Promise<void> {
    const chain = this.activeChains.get(chainId);
    if (chain) {
      chain.status = 'completed';
      this.emit('chain:completed', { chainId, conclusion: step.content });
    }
  }

  /**
   * 自我反思和修正
   */
  async reflect(chainId: string): Promise<CoTStep | null> {
    if (!this.config.enableReflection) {
      return null;
    }

    const chain = this.activeChains.get(chainId);
    if (!chain) {
      throw new Error(`Chain ${chainId} not found`);
    }

    // 分析之前的步骤，找出需要修正的地方
    const reflection = this.analyzeSteps(chain.steps);
    
    if (!reflection.needsRevision) {
      return null;
    }

    // 创建反思步骤
    const step = this.createStep(
      chainId,
      CoTStepType.REFLECTION,
      reflection.content,
      reflection.reasoning,
      { revisionOf: reflection.targetStepId }
    );

    await this.executeStep(chainId, step);
    
    return step;
  }

  /**
   * 分析步骤（用于反思）
   */
  private analyzeSteps(steps: CoTStep[]): {
    needsRevision: boolean;
    content: string;
    reasoning: string;
    targetStepId?: string;
  } {
    // 简单的分析逻辑：检查是否有失败的步骤
    const failedStep = steps.find(s => s.status === 'failed');
    
    if (failedStep) {
      return {
        needsRevision: true,
        content: `检测到步骤 ${failedStep.id} 失败，需要重新评估`,
        reasoning: '失败步骤分析',
        targetStepId: failedStep.id,
      };
    }

    // 检查置信度低的步骤
    const lowConfidenceStep = steps.find(
      s => s.metadata?.confidence && s.metadata.confidence < 0.5
    );

    if (lowConfidenceStep) {
      return {
        needsRevision: true,
        content: `步骤 ${lowConfidenceStep.id} 置信度较低，需要验证`,
        reasoning: '低置信度检测',
        targetStepId: lowConfidenceStep.id,
      };
    }

    return {
      needsRevision: false,
      content: '',
      reasoning: '',
    };
  }

  /**
   * 生成最终答案
   */
  async generateConclusion(chainId: string): Promise<string> {
    const chain = this.activeChains.get(chainId);
    if (!chain) {
      throw new Error(`Chain ${chainId} not found`);
    }

    // 收集所有步骤的内容
    const thoughts = chain.steps
      .filter(s => s.type === CoTStepType.THOUGHT)
      .map(s => s.content);

    const conclusion = thoughts.join('\n');
    
    // 创建结论步骤
    this.createStep(
      chainId,
      CoTStepType.CONCLUSION,
      conclusion,
      '基于上述推理生成最终答案'
    );

    return conclusion;
  }

  /**
   * 暂停思维链
   */
  pauseChain(chainId: string): void {
    const chain = this.activeChains.get(chainId);
    if (chain) {
      chain.status = 'paused';
      this.emit('chain:paused', { chainId });
    }
  }

  /**
   * 恢复思维链
   */
  resumeChain(chainId: string): void {
    const chain = this.activeChains.get(chainId);
    if (chain) {
      chain.status = 'active';
      this.emit('chain:resumed', { chainId });
    }
  }

  /**
   * 取消思维链
   */
  cancelChain(chainId: string): void {
    const chain = this.activeChains.get(chainId);
    if (chain) {
      chain.status = 'failed';
      this.emit('chain:cancelled', { chainId });
    }
  }

  /**
   * 获取思维链状态
   */
  getChainStatus(chainId: string): ChainOfThought | undefined {
    return this.activeChains.get(chainId);
  }

  /**
   * 导出思维链
   */
  exportChain(chainId: string, format: ExportFormat = 'json'): string {
    const chain = this.activeChains.get(chainId);
    if (!chain) {
      throw new Error(`Chain ${chainId} not found`);
    }

    switch (format) {
      case 'markdown':
        return this.toMarkdown(chain);
      case 'mermaid':
        return this.toMermaid(chain);
      case 'json':
      default:
        return JSON.stringify(chain, null, 2);
    }
  }

  /**
   * 转换为 Markdown
   */
  private toMarkdown(chain: ChainOfThought): string {
    const lines: string[] = [
      `# Chain of Thought: ${chain.id}`,
      '',
      `**Task ID:** ${chain.taskId}`,
      `**Status:** ${chain.status}`,
      `**Created:** ${chain.createdAt.toISOString()}`,
      '',
      '## Steps',
      '',
    ];

    for (const step of chain.steps) {
      const icon = this.getStepIcon(step.type);
      lines.push(`### ${icon} Step ${step.order + 1} (${step.type})`);
      lines.push('');
      lines.push(`**Content:** ${step.content}`);
      if (step.reasoning) {
        lines.push(`**Reasoning:** ${step.reasoning}`);
      }
      lines.push(`**Status:** ${step.status}`);
      lines.push('');
    }

    return lines.join('\n');
  }

  /**
   * 转换为 Mermaid 流程图
   */
  private toMermaid(chain: ChainOfThought): string {
    const lines: string[] = [
      '```mermaid',
      'flowchart TD',
    ];

    for (const step of chain.steps) {
      const nodeId = `step${step.order}`;
      const label = `${step.type}: ${step.content.substring(0, 30)}...`;
      lines.push(`  ${nodeId}["${label}"]`);

      if (step.order > 0) {
        const prevId = `step${step.order - 1}`;
        lines.push(`  ${prevId} --> ${nodeId}`);
      }
    }

    lines.push('```');
    return lines.join('\n');
  }

  /**
   * 获取步骤图标
   */
  private getStepIcon(type: CoTStepType): string {
    switch (type) {
      case CoTStepType.THOUGHT:
        return '💭';
      case CoTStepType.ACTION:
        return '🔧';
      case CoTStepType.OBSERVATION:
        return '👁️';
      case CoTStepType.REFLECTION:
        return '🤔';
      case CoTStepType.CONCLUSION:
        return '✅';
      default:
        return '📝';
    }
  }

  /**
   * 转换为可视化格式
   */
  toVisualization(chainId: string): CoTVisualization {
    const chain = this.activeChains.get(chainId);
    if (!chain) {
      throw new Error(`Chain ${chainId} not found`);
    }

    const steps: VisualStep[] = chain.steps.map(step => ({
      id: step.id,
      type: step.type,
      content: step.content,
      reasoning: step.reasoning,
      status: step.status,
      timestamp: step.timestamp,
      order: step.order,
      metadata: step.metadata,
      icon: this.getStepIcon(step.type),
      color: this.getStepColor(step.status),
      connections: this.getStepConnections(step, chain.steps),
    }));

    const branches: VisualBranch[] = Array.from(this.branches.values())
      .filter(b => b.steps.some(s => chain.steps.find(cs => cs.id === s.id)))
      .map(b => ({
        id: b.id,
        parentBranchId: b.parentBranchId,
        forkStepId: b.forkStepId,
        steps: b.steps.map(s => s.id),
        status: b.status,
        score: b.score,
      }));

    const statistics: CoTStatistics = {
      totalSteps: chain.steps.length,
      completedSteps: chain.steps.filter(s => s.status === 'completed').length,
      failedSteps: chain.steps.filter(s => s.status === 'failed').length,
      averageConfidence: this.calculateAverageConfidence(chain.steps),
      duration: chain.updatedAt.getTime() - chain.createdAt.getTime(),
    };

    return {
      id: chain.id,
      steps,
      branches,
      statistics,
    };
  }

  /**
   * 获取步骤颜色
   */
  private getStepColor(status: CoTStepStatus): string {
    switch (status) {
      case 'completed':
        return '#4CAF50';
      case 'running':
        return '#2196F3';
      case 'failed':
        return '#F44336';
      case 'revised':
        return '#FF9800';
      case 'pending':
      default:
        return '#9E9E9E';
    }
  }

  /**
   * 获取步骤连接
   */
  private getStepConnections(step: CoTStep, allSteps: CoTStep[]): string[] {
    const connections: string[] = [];
    
    // 连接到父步骤
    if (step.parentStepId) {
      connections.push(step.parentStepId);
    }
    
    // 连接到下一个步骤
    const nextStep = allSteps.find(s => s.order === step.order + 1);
    if (nextStep) {
      connections.push(nextStep.id);
    }
    
    return connections;
  }

  /**
   * 计算平均置信度
   */
  private calculateAverageConfidence(steps: CoTStep[]): number | undefined {
    const confidences = steps
      .filter(s => s.metadata?.confidence !== undefined)
      .map(s => s.metadata!.confidence!);
    
    if (confidences.length === 0) {
      return undefined;
    }
    
    return confidences.reduce((a, b) => a + b, 0) / confidences.length;
  }

  /**
   * 清理已完成的思维链
   */
  cleanup(): void {
    const completedChains: string[] = [];
    
    for (const [id, chain] of this.activeChains) {
      if (chain.status === 'completed' || chain.status === 'failed') {
        completedChains.push(id);
      }
    }
    
    for (const id of completedChains) {
      this.activeChains.delete(id);
    }
    
    if (completedChains.length > 0) {
      logger.info('CoTEngine', `Cleaned up ${completedChains.length} completed chains`);
    }
  }
}

// 导出单例
export const cotEngine = new CoTEngine();
