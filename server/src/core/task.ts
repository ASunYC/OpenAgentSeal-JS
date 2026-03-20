/**
 * Task - 任务定义
 * 支持多种任务类型和优先级队列
 */

export type TaskType = 'chat' | 'execute_tool' | 'process_file' | 'generate_code' | 'generate_doc' | 'cot';
export type TaskStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled' | 'paused';

export interface Task {
  id: string;
  type: TaskType;
  payload: any;
  priority: number; // 1-10, 数字越小优先级越高
  status: TaskStatus;
  createdAt: Date;
  startedAt?: Date;
  completedAt?: Date;
  agentId: string;
  result?: any;
  error?: string;
  parentTaskId?: string; // 父任务ID（用于子任务）
  metadata?: Record<string, any>;
}

export interface TaskOptions {
  type: TaskType;
  payload: any;
  priority?: number;
  agentId: string;
  parentTaskId?: string;
  metadata?: Record<string, any>;
}

/**
 * 创建新任务
 */
export function createTask(options: TaskOptions): Task {
  return {
    id: generateTaskId(),
    type: options.type,
    payload: options.payload,
    priority: options.priority ?? 5,
    status: 'pending',
    createdAt: new Date(),
    agentId: options.agentId,
    parentTaskId: options.parentTaskId,
    metadata: options.metadata,
  };
}

/**
 * 生成任务ID
 */
function generateTaskId(): string {
  return `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * 任务优先级比较器（用于最小堆）
 * 优先级数字越小越靠前，相同优先级按创建时间排序
 */
export function compareTaskPriority(a: Task, b: Task): number {
  if (a.priority !== b.priority) {
    return a.priority - b.priority;
  }
  return a.createdAt.getTime() - b.createdAt.getTime();
}
