/**
 * ReActEngine - ReAct (Reasoning + Acting) 引擎
 * 实现 Thought -> Action -> Observation 循环
 */

import { CoTEngine, CoTEngineConfig } from './cot-engine';
import {
  CoTStepType,
  CoTStep,
  ChainOfThought,
  ReActState,
} from './types';
import { Task } from '../core/task';
import { logger } from '../utils/logger';

export interface ReActEngineConfig extends CoTEngineConfig {
  maxIterations?: number;
  stopCondition?: (state: ReActState) => boolean;
}

export class ReActEngine extends CoTEngine {
  private reactConfig: ReActEngineConfig;

  constructor(config: ReActEngineConfig = {}) {
    super(config);
    this.reactConfig = {
      maxIterations: config.maxIterations || 10,
      stopCondition: config.stopCondition,
      ...config,
    };
  }

  /**
   * 运行 ReAct 循环
   * Thought -> Action -> Observation -> (重复直到完成)
   */
  async runReActLoop(task: Task, context: any = {}): Promise<string> {
    const chain = this.createChain(task, context);
    const state: ReActState = {
      iteration: 0,
      isComplete: false,
    };

    logger.info('ReActEngine', `Starting ReAct loop for task ${task.id}`);

    try {
      while (state.iteration < (this.reactConfig.maxIterations || 10)) {
        state.iteration++;
        
        logger.debug('ReActEngine', `Iteration ${state.iteration} started`);

        // 1. Thought: 思考下一步
        state.thought = await this.generateThought(chain, state);
        
        // 检查是否应该停止
        if (this.shouldStop(state)) {
          state.isComplete = true;
          break;
        }

        // 2. Action: 决定执行什么动作
        state.action = await this.decideAction(chain, state);
        
        // 3. Observation: 执行并观察结果
        state.observation = await this.executeAndObserve(chain, state);

        // 4. 检查是否完成
        if (this.isComplete(state)) {
          state.isComplete = true;
          break;
        }
      }

      if (!state.isComplete) {
        logger.warn('ReActEngine', `Max iterations reached for task ${task.id}`);
        throw new Error(`Task couldn't be completed after ${this.reactConfig.maxIterations} iterations`);
      }

      // 生成最终答案
      const conclusion = await this.generateConclusion(chain.id);
      
      logger.info('ReActEngine', `ReAct loop completed for task ${task.id}`);
      
      return conclusion;

    } catch (error) {
      logger.error('ReActEngine', `ReAct loop failed for task ${task.id}`, error);
      throw error;
    }
  }

  /**
   * 生成思考步骤
   */
  private async generateThought(chain: ChainOfThought, state: ReActState): Promise<CoTStep> {
    // 构建思考内容
    let thoughtContent = '';
    
    if (state.iteration === 1) {
      thoughtContent = `开始分析任务: ${chain.context.task?.message || '未知任务'}`;
    } else {
      thoughtContent = `基于上一步的观察，我需要继续思考...`;
    }

    // 如果有之前的观察，将其纳入思考
    if (state.observation) {
      thoughtContent += `\n上一步观察结果: ${state.observation.content}`;
    }

    const thought = this.createStep(
      chain.id,
      CoTStepType.THOUGHT,
      thoughtContent,
      `ReAct iteration ${state.iteration} - Thought step`
    );

    // 执行思考步骤
    await this.nextStep(chain.id);

    return thought;
  }

  /**
   * 决定执行什么动作
   */
  private async decideAction(chain: ChainOfThought, state: ReActState): Promise<CoTStep> {
    // 根据思考内容决定动作
    const actionContent = this.determineAction(state);

    const action = this.createStep(
      chain.id,
      CoTStepType.ACTION,
      actionContent,
      `ReAct iteration ${state.iteration} - Action step`,
      {
        toolName: this.extractToolName(actionContent),
        toolArgs: this.extractToolArgs(actionContent),
      }
    );

    // 执行动作步骤
    await this.nextStep(chain.id);

    return action;
  }

  /**
   * 确定动作内容
   */
  private determineAction(state: ReActState): string {
    // 这里应该根据 LLM 的输出来决定动作
    // 简化版本：返回一个示例动作
    if (state.iteration === 1) {
      return '分析任务需求并制定计划';
    }
    return '继续执行下一步操作';
  }

  /**
   * 从动作内容中提取工具名
   */
  private extractToolName(actionContent: string): string {
    // 简化实现：返回一个默认工具名
    // 实际应该解析 LLM 输出
    return 'default_tool';
  }

  /**
   * 从动作内容中提取工具参数
   */
  private extractToolArgs(actionContent: string): any {
    // 简化实现
    return { action: actionContent };
  }

  /**
   * 执行动作并观察结果
   */
  private async executeAndObserve(chain: ChainOfThought, state: ReActState): Promise<CoTStep> {
    // 执行动作（这里触发外部工具执行）
    const actionResult = await this.executeAction(chain.id, state.action!);

    // 创建观察步骤
    const observation = this.createStep(
      chain.id,
      CoTStepType.OBSERVATION,
      `观察结果: ${JSON.stringify(actionResult)}`,
      `ReAct iteration ${state.iteration} - Observation step`,
      {
        toolResult: actionResult,
      }
    );

    // 执行观察步骤
    await this.nextStep(chain.id);

    return observation;
  }

  /**
   * 执行动作
   */
  private async executeAction(chainId: string, action: CoTStep): Promise<any> {
    // 触发动作执行事件
    this.emit('react:action', { chainId, action });

    // 等待动作完成
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Action execution timeout'));
      }, 30000);

      const onActionResult = (data: { chainId: string; actionId: string; result: any }) => {
        if (data.chainId === chainId && data.actionId === action.id) {
          clearTimeout(timeout);
          this.off('react:action:result', onActionResult);
          resolve(data.result);
        }
      };

      this.on('react:action:result', onActionResult);
    });
  }

  /**
   * 标记动作执行结果
   */
  completeAction(chainId: string, actionId: string, result: any): void {
    this.emit('react:action:result', { chainId, actionId, result });
  }

  /**
   * 检查是否应该停止
   */
  private shouldStop(state: ReActState): boolean {
    // 使用自定义停止条件
    if (this.reactConfig.stopCondition) {
      return this.reactConfig.stopCondition(state);
    }

    // 默认停止条件：思考内容包含 "完成" 或 "结束"
    if (state.thought) {
      const content = state.thought.content.toLowerCase();
      return content.includes('完成') || content.includes('结束') || content.includes('done') || content.includes('finish');
    }

    return false;
  }

  /**
   * 检查是否完成
   */
  private isComplete(state: ReActState): boolean {
    // 检查观察结果是否表示任务完成
    if (state.observation) {
      const content = state.observation.content.toLowerCase();
      return content.includes('成功') || content.includes('完成') || content.includes('success') || content.includes('complete');
    }

    return false;
  }

  /**
   * 流式 ReAct 循环
   * 生成器版本，用于实时推送步骤更新
   */
  async *streamReActLoop(task: Task, context: any = {}): AsyncGenerator<{
    type: 'thought' | 'action' | 'observation' | 'conclusion' | 'error';
    content: string;
    step?: CoTStep;
  }> {
    const chain = this.createChain(task, context);
    const state: ReActState = {
      iteration: 0,
      isComplete: false,
    };

    try {
      while (state.iteration < (this.reactConfig.maxIterations || 10)) {
        state.iteration++;

        // Thought
        state.thought = await this.generateThought(chain, state);
        yield { type: 'thought', content: state.thought.content, step: state.thought };

        if (this.shouldStop(state)) {
          state.isComplete = true;
          break;
        }

        // Action
        state.action = await this.decideAction(chain, state);
        yield { type: 'action', content: state.action.content, step: state.action };

        // Observation
        state.observation = await this.executeAndObserve(chain, state);
        yield { type: 'observation', content: state.observation.content, step: state.observation };

        if (this.isComplete(state)) {
          state.isComplete = true;
          break;
        }
      }

      if (!state.isComplete) {
        yield {
          type: 'error',
          content: `Task couldn't be completed after ${this.reactConfig.maxIterations} iterations`,
        };
        return;
      }

      // Conclusion
      const conclusion = await this.generateConclusion(chain.id);
      yield { type: 'conclusion', content: conclusion };

    } catch (error) {
      yield {
        type: 'error',
        content: error instanceof Error ? error.message : String(error),
      };
    }
  }
}

// 导出单例
export const reactEngine = new ReActEngine();
