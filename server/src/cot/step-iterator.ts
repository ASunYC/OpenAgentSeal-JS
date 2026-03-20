/**
 * CoTStepIterator - 步骤迭代器
 * 实现迭代器模式，支持同步/异步执行、步骤回滚、并行执行
 */

import { EventEmitter } from 'events';
import {
  CoTStep,
  ChainOfThought,
  StepIterator,
  IteratorStatus,
  StepContext,
  CoTStepType,
} from './types';
import { CoTEngine } from './cot-engine';
import { logger } from '../utils/logger';

export interface CoTStepIteratorConfig {
  autoExecute?: boolean;
  maxConcurrent?: number;
}

export class CoTStepIterator extends EventEmitter implements StepIterator {
  chainId: string;
  currentIndex: number = -1;
  steps: CoTStep[] = [];
  status: IteratorStatus = IteratorStatus.IDLE;

  private context: StepContext;
  private engine: CoTEngine;
  private config: CoTStepIteratorConfig;
  private history: CoTStep[] = []; // 执行历史，用于回滚
  private skipCount: number = 0; // 待跳过的步数

  constructor(
    chain: ChainOfThought,
    engine: CoTEngine,
    context: StepContext,
    config: CoTStepIteratorConfig = {}
  ) {
    super();
    this.chainId = chain.id;
    this.steps = chain.steps;
    this.engine = engine;
    this.context = context;
    this.config = {
      autoExecute: config.autoExecute ?? true,
      maxConcurrent: config.maxConcurrent ?? 1,
    };
  }

  /**
   * 是否有下一步
   */
  hasNext(): boolean {
    return this.currentIndex < this.steps.length - 1;
  }

  /**
   * 执行下一步
   */
  async next(): Promise<CoTStep> {
    if (!this.hasNext()) {
      throw new Error('No more steps');
    }

    // 检查是否被暂停或取消
    if (this.status === IteratorStatus.PAUSED) {
      throw new Error('Iterator is paused');
    }

    if (this.status === IteratorStatus.CANCELLED) {
      throw new Error('Iterator is cancelled');
    }

    this.currentIndex++;
    const step = this.steps[this.currentIndex];

    // 处理跳过
    if (this.skipCount > 0) {
      this.skipCount--;
      step.status = 'completed';
      step.metadata = { ...step.metadata, skipped: true };
      this.emit('step:skipped', { chainId: this.chainId, step });
      return step;
    }

    // 执行步骤
    if (this.config.autoExecute) {
      await this.executeStep(step);
    }

    return step;
  }

  /**
   * 执行单个步骤
   */
  private async executeStep(step: CoTStep): Promise<void> {
    this.status = IteratorStatus.RUNNING;
    step.status = 'running';

    // 触发事件
    this.emit('step:start', { chainId: this.chainId, step, context: this.context });

    try {
      switch (step.type) {
        case CoTStepType.THOUGHT:
          await this.executeThoughtStep(step);
          break;
        case CoTStepType.ACTION:
          await this.executeActionStep(step);
          break;
        case CoTStepType.OBSERVATION:
          await this.executeObservationStep(step);
          break;
        case CoTStepType.REFLECTION:
          await this.executeReflectionStep(step);
          break;
        case CoTStepType.CONCLUSION:
          await this.executeConclusionStep(step);
          break;
        default:
          throw new Error(`Unknown step type: ${step.type}`);
      }

      step.status = 'completed';
      this.history.push(step);
      this.emit('step:complete', { chainId: this.chainId, step, context: this.context });

    } catch (error) {
      step.status = 'failed';
      this.emit('step:error', { chainId: this.chainId, step, error, context: this.context });
      throw error;
    }
  }

  /**
   * 执行思考步骤
   */
  private async executeThoughtStep(step: CoTStep): Promise<void> {
    logger.debug('CoTStepIterator', `Executing thought step ${step.id}`, {
      content: step.content,
    });

    // 思考步骤：记录推理过程
    // 实际思考内容由 LLM 生成，这里只是执行标记
    await this.delay(100); // 模拟处理时间
  }

  /**
   * 执行动作步骤
   */
  private async executeActionStep(step: CoTStep): Promise<void> {
    logger.debug('CoTStepIterator', `Executing action step ${step.id}`, {
      toolName: step.metadata?.toolName,
    });

    // 触发动作执行事件
    this.emit('step:action', { chainId: this.chainId, step, context: this.context });

    // 等待动作完成
    await this.waitForAction(step);
  }

  /**
   * 等待动作完成
   */
  private async waitForAction(step: CoTStep): Promise<void> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error(`Action step ${step.id} timeout`));
      }, 30000);

      const onActionComplete = (data: {
        chainId: string;
        stepId: string;
        result: any;
      }) => {
        if (data.chainId === this.chainId && data.stepId === step.id) {
          clearTimeout(timeout);
          this.off('action:complete', onActionComplete);

          // 更新步骤元数据
          step.metadata = {
            ...step.metadata,
            toolResult: data.result,
          };

          resolve();
        }
      };

      this.on('action:complete', onActionComplete);
    });
  }

  /**
   * 标记动作完成
   */
  completeAction(stepId: string, result: any): void {
    this.emit('action:complete', { chainId: this.chainId, stepId, result });
  }

  /**
   * 执行观察步骤
   */
  private async executeObservationStep(step: CoTStep): Promise<void> {
    logger.debug('CoTStepIterator', `Executing observation step ${step.id}`, {
      content: step.content,
    });

    // 观察步骤：记录观察结果
    await this.delay(50);
  }

  /**
   * 执行反思步骤
   */
  private async executeReflectionStep(step: CoTStep): Promise<void> {
    logger.debug('CoTStepIterator', `Executing reflection step ${step.id}`, {
      content: step.content,
    });

    // 反思步骤：评估之前的推理
    await this.delay(100);
  }

  /**
   * 执行结论步骤
   */
  private async executeConclusionStep(step: CoTStep): Promise<void> {
    logger.debug('CoTStepIterator', `Executing conclusion step ${step.id}`, {
      content: step.content,
    });

    // 结论步骤：生成最终答案
    this.status = IteratorStatus.COMPLETED;
    this.emit('iterator:completed', { chainId: this.chainId, step });
  }

  /**
   * 回退到上一步
   */
  previous(): CoTStep | null {
    if (this.currentIndex <= 0) {
      return null;
    }

    this.currentIndex--;
    const step = this.steps[this.currentIndex];

    // 从历史中移除
    const historyIndex = this.history.findIndex(s => s.id === step.id);
    if (historyIndex >= 0) {
      this.history.splice(historyIndex, 1);
    }

    // 重置步骤状态
    step.status = 'pending';

    this.emit('step:rollback', { chainId: this.chainId, step });

    return step;
  }

  /**
   * 预览下一步（不移除）
   */
  peek(): CoTStep | null {
    const nextIndex = this.currentIndex + 1;
    if (nextIndex >= this.steps.length) {
      return null;
    }
    return this.steps[nextIndex];
  }

  /**
   * 暂停迭代器
   */
  pause(): void {
    if (this.status === IteratorStatus.RUNNING) {
      this.status = IteratorStatus.PAUSED;
      this.emit('iterator:paused', { chainId: this.chainId });
    }
  }

  /**
   * 恢复迭代器
   */
  resume(): void {
    if (this.status === IteratorStatus.PAUSED) {
      this.status = IteratorStatus.RUNNING;
      this.emit('iterator:resumed', { chainId: this.chainId });
    }
  }

  /**
   * 取消迭代器
   */
  cancel(): void {
    this.status = IteratorStatus.CANCELLED;
    this.emit('iterator:cancelled', { chainId: this.chainId });
  }

  /**
   * 跳过 N 步
   */
  skip(n: number): void {
    this.skipCount = n;
    this.emit('iterator:skip', { chainId: this.chainId, count: n });
  }

  /**
   * 运行到结束
   */
  async runToEnd(): Promise<CoTStep[]> {
    const executedSteps: CoTStep[] = [];

    try {
      while (this.hasNext()) {
        const step = await this.next();
        executedSteps.push(step);
      }
    } catch (error) {
      this.status = IteratorStatus.ERROR;
      this.emit('iterator:error', { chainId: this.chainId, error });
      throw error;
    }

    return executedSteps;
  }

  /**
   * 流式执行
   */
  async *stream(): AsyncGenerator<{
    type: 'step' | 'complete' | 'error';
    step?: CoTStep;
    error?: Error;
  }> {
    try {
      while (this.hasNext()) {
        const step = await this.next();
        yield { type: 'step', step };
      }

      yield { type: 'complete' };
    } catch (error) {
      yield { type: 'error', error: error instanceof Error ? error : new Error(String(error)) };
    }
  }

  /**
   * 获取执行历史
   */
  getHistory(): CoTStep[] {
    return [...this.history];
  }

  /**
   * 获取当前步骤
   */
  getCurrentStep(): CoTStep | null {
    if (this.currentIndex < 0 || this.currentIndex >= this.steps.length) {
      return null;
    }
    return this.steps[this.currentIndex];
  }

  /**
   * 获取迭代器状态
   */
  getIteratorStatus(): {
    status: IteratorStatus;
    currentIndex: number;
    totalSteps: number;
    completedSteps: number;
  } {
    return {
      status: this.status,
      currentIndex: this.currentIndex,
      totalSteps: this.steps.length,
      completedSteps: this.history.length,
    };
  }

  /**
   * 延迟辅助函数
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 事件监听（类型安全）
   */
  on(event: string, listener: (...args: any[]) => void): this {
    return super.on(event, listener);
  }

  off(event: string, listener: (...args: any[]) => void): this {
    return super.off(event, listener);
  }
}
