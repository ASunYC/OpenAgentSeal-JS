/**
 * CoT (Chain of Thought) 类型定义
 */

import { Task } from '../core/task';

// CoT步骤类型
export enum CoTStepType {
  THOUGHT = 'thought',      // 思考步骤
  ACTION = 'action',        // 执行动作（调用工具）
  OBSERVATION = 'observation', // 观察结果
  REFLECTION = 'reflection',   // 反思/自我修正
  CONCLUSION = 'conclusion'    // 最终结论
}

// CoT步骤状态
export type CoTStepStatus = 'pending' | 'running' | 'completed' | 'failed' | 'revised';

// CoT步骤
export interface CoTStep {
  id: string;
  taskId: string;
  type: CoTStepType;
  content: string;         // 步骤内容
  reasoning: string;       // 推理过程
  timestamp: Date;
  order: number;           // 步骤顺序
  parentStepId?: string;   // 父步骤（用于分支）
  status: CoTStepStatus;
  metadata?: {
    toolName?: string;     // 如果是action步骤，记录工具名
    toolArgs?: any;        // 工具参数
    toolResult?: any;      // 工具返回结果
    confidence?: number;   // 置信度
    revisionOf?: string;   // 修正了哪个步骤
    skipped?: boolean;     // 是否被跳过
  };
}

// 思维链
export interface ChainOfThought {
  id: string;
  taskId: string;
  steps: CoTStep[];
  currentStep: number;
  status: 'active' | 'paused' | 'completed' | 'failed';
  createdAt: Date;
  updatedAt: Date;
  maxSteps: number;        // 最大步骤数限制
  context: any;            // 任务上下文
}

// CoT分支
export interface CoTBranch {
  id: string;
  parentBranchId?: string;
  forkStepId: string;      // 从哪一步分叉
  steps: CoTStep[];
  status: 'active' | 'merged' | 'abandoned';
  score?: number;          // 分支评分
}

// 步骤执行上下文
export interface StepContext {
  chain: ChainOfThought;
  previousSteps: CoTStep[];
  globalContext: any;
  memory: any; // ShortTermMemory 将在后续实现
  tools: any[];
}

// 迭代器状态
export enum IteratorStatus {
  IDLE = 'idle',
  RUNNING = 'running',
  PAUSED = 'paused',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
  ERROR = 'error'
}

// 步骤迭代器
export interface StepIterator {
  chainId: string;
  currentIndex: number;
  steps: CoTStep[];
  
  // 迭代器方法
  hasNext(): boolean;
  next(): Promise<CoTStep>;
  previous(): CoTStep | null;  // 支持回退
  peek(): CoTStep | null;      // 预览下一步
  
  // 控制方法
  pause(): void;
  resume(): void;
  cancel(): void;
  skip(n: number): void;       // 跳过N步
  
  // 状态
  status: IteratorStatus;
}

// 可视化步骤
export interface VisualStep {
  id: string;
  type: CoTStepType;
  content: string;
  reasoning: string;
  status: CoTStepStatus;
  timestamp: Date;
  order: number;
  metadata?: CoTStep['metadata'];
  icon: string;
  color: string;
  connections: string[];
}

// 可视化分支
export interface VisualBranch {
  id: string;
  parentBranchId?: string;
  forkStepId: string;
  steps: string[]; // 步骤ID列表
  status: CoTBranch['status'];
  score?: number;
}

// CoT统计
export interface CoTStatistics {
  totalSteps: number;
  completedSteps: number;
  failedSteps: number;
  averageConfidence?: number;
  duration: number; // 毫秒
}

// CoT可视化
export interface CoTVisualization {
  id: string;
  steps: VisualStep[];
  branches: VisualBranch[];
  statistics: CoTStatistics;
}

// 导出格式
export type ExportFormat = 'markdown' | 'json' | 'mermaid';

// ReAct 循环状态
export interface ReActState {
  thought?: CoTStep;
  action?: CoTStep;
  observation?: CoTStep;
  iteration: number;
  isComplete: boolean;
}
