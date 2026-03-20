/**
 * TaskQueue - 优先级任务队列
 * 使用最小堆实现，支持任务取消/暂停/恢复
 */

import { EventEmitter } from 'events';
import { Task, TaskStatus, compareTaskPriority, createTask, TaskOptions } from './task';
import { logger } from '../utils/logger';

export interface TaskQueueStatus {
  pending: number;
  running: boolean;
  currentTask?: Task;
  completed: number;
  failed: number;
}

export type TaskQueueEvent = 
  | 'task:added'
  | 'task:started'
  | 'task:completed'
  | 'task:failed'
  | 'task:cancelled'
  | 'task:paused'
  | 'task:resumed'
  | 'queue:paused'
  | 'queue:resumed'
  | 'queue:empty';

export class TaskQueue extends EventEmitter {
  private queue: Task[] = [];
  private running: boolean = false;
  private paused: boolean = false;
  private currentTask?: Task;
  private completedCount: number = 0;
  private failedCount: number = 0;
  private agentId: string;
  private processing: boolean = false;

  constructor(agentId: string) {
    super();
    this.agentId = agentId;
  }

  /**
   * 添加任务到队列
   */
  enqueue(options: TaskOptions): Task {
    const task = createTask({
      ...options,
      agentId: this.agentId,
    });

    // 插入到正确位置（保持最小堆性质）
    this.insertTask(task);
    
    logger.debug('TaskQueue', `Task ${task.id} added to queue`, { 
      type: task.type, 
      priority: task.priority 
    });
    
    this.emit('task:added', task);
    
    // 如果队列未暂停且没有在处理，开始处理
    if (!this.paused && !this.processing) {
      this.processNext();
    }
    
    return task;
  }

  /**
   * 插入任务到正确位置
   */
  private insertTask(task: Task): void {
    this.queue.push(task);
    this.heapifyUp(this.queue.length - 1);
  }

  /**
   * 上浮操作
   */
  private heapifyUp(index: number): void {
    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2);
      if (compareTaskPriority(this.queue[index], this.queue[parentIndex]) < 0) {
        this.swap(index, parentIndex);
        index = parentIndex;
      } else {
        break;
      }
    }
  }

  /**
   * 下沉操作
   */
  private heapifyDown(index: number): void {
    const length = this.queue.length;
    
    while (true) {
      let smallest = index;
      const leftChild = 2 * index + 1;
      const rightChild = 2 * index + 2;
      
      if (leftChild < length && 
          compareTaskPriority(this.queue[leftChild], this.queue[smallest]) < 0) {
        smallest = leftChild;
      }
      
      if (rightChild < length && 
          compareTaskPriority(this.queue[rightChild], this.queue[smallest]) < 0) {
        smallest = rightChild;
      }
      
      if (smallest !== index) {
        this.swap(index, smallest);
        index = smallest;
      } else {
        break;
      }
    }
  }

  /**
   * 交换两个元素
   */
  private swap(i: number, j: number): void {
    [this.queue[i], this.queue[j]] = [this.queue[j], this.queue[i]];
  }

  /**
   * 取出优先级最高的任务
   */
  dequeue(): Task | undefined {
    if (this.queue.length === 0) {
      return undefined;
    }
    
    const task = this.queue[0];
    const lastTask = this.queue.pop()!;
    
    if (this.queue.length > 0) {
      this.queue[0] = lastTask;
      this.heapifyDown(0);
    }
    
    return task;
  }

  /**
   * 查看队列头部任务（不移除）
   */
  peek(): Task | undefined {
    return this.queue[0];
  }

  /**
   * 处理下一个任务
   */
  private async processNext(): Promise<void> {
    if (this.processing || this.paused || this.queue.length === 0) {
      return;
    }
    
    this.processing = true;
    this.running = true;
    
    const task = this.dequeue();
    if (!task) {
      this.processing = false;
      this.running = false;
      return;
    }
    
    this.currentTask = task;
    task.status = 'running';
    task.startedAt = new Date();
    
    logger.info('TaskQueue', `Starting task ${task.id}`, { 
      type: task.type, 
      agentId: this.agentId 
    });
    
    this.emit('task:started', task);
    
    try {
      // 任务执行由外部处理，这里只负责状态管理
      this.emit('task:execute', task);
    } catch (error) {
      this.handleTaskError(task, error);
    }
  }

  /**
   * 标记任务完成
   */
  completeTask(taskId: string, result?: any): void {
    const task = this.findTask(taskId);
    if (!task) {
      logger.warn('TaskQueue', `Task ${taskId} not found for completion`);
      return;
    }
    
    task.status = 'completed';
    task.completedAt = new Date();
    task.result = result;
    this.completedCount++;
    
    if (this.currentTask?.id === taskId) {
      this.currentTask = undefined;
      this.running = false;
      this.processing = false;
    }
    
    logger.info('TaskQueue', `Task ${taskId} completed`, { result });
    this.emit('task:completed', task);
    
    // 继续处理下一个任务
    this.processNext();
  }

  /**
   * 标记任务失败
   */
  failTask(taskId: string, error: string): void {
    const task = this.findTask(taskId);
    if (!task) {
      logger.warn('TaskQueue', `Task ${taskId} not found for failure`);
      return;
    }
    
    this.handleTaskError(task, new Error(error));
  }

  /**
   * 处理任务错误
   */
  private handleTaskError(task: Task, error: any): void {
    task.status = 'failed';
    task.completedAt = new Date();
    task.error = error instanceof Error ? error.message : String(error);
    this.failedCount++;
    
    if (this.currentTask?.id === task.id) {
      this.currentTask = undefined;
      this.running = false;
      this.processing = false;
    }
    
    logger.error('TaskQueue', `Task ${task.id} failed`, error);
    this.emit('task:failed', task, error);
    
    // 继续处理下一个任务
    this.processNext();
  }

  /**
   * 取消任务
   */
  cancel(taskId: string): boolean {
    // 检查是否是当前运行的任务
    if (this.currentTask?.id === taskId) {
      this.currentTask.status = 'cancelled';
      this.currentTask.completedAt = new Date();
      this.currentTask = undefined;
      this.running = false;
      this.processing = false;
      
      logger.info('TaskQueue', `Current task ${taskId} cancelled`);
      this.emit('task:cancelled', { id: taskId });
      
      // 继续处理下一个任务
      this.processNext();
      return true;
    }
    
    // 在队列中查找
    const index = this.queue.findIndex(t => t.id === taskId);
    if (index >= 0) {
      const task = this.queue[index];
      task.status = 'cancelled';
      task.completedAt = new Date();
      
      // 从队列中移除
      this.queue.splice(index, 1);
      // 重新堆化
      this.rebuildHeap();
      
      logger.info('TaskQueue', `Task ${taskId} cancelled and removed from queue`);
      this.emit('task:cancelled', task);
      return true;
    }
    
    return false;
  }

  /**
   * 重新构建堆
   */
  private rebuildHeap(): void {
    for (let i = Math.floor(this.queue.length / 2) - 1; i >= 0; i--) {
      this.heapifyDown(i);
    }
  }

  /**
   * 暂停队列
   */
  pause(): void {
    this.paused = true;
    logger.info('TaskQueue', `Queue for agent ${this.agentId} paused`);
    this.emit('queue:paused');
  }

  /**
   * 恢复队列
   */
  resume(): void {
    this.paused = false;
    logger.info('TaskQueue', `Queue for agent ${this.agentId} resumed`);
    this.emit('queue:resumed');
    
    // 继续处理
    this.processNext();
  }

  /**
   * 获取队列状态
   */
  getStatus(): TaskQueueStatus {
    return {
      pending: this.queue.length,
      running: this.running,
      currentTask: this.currentTask,
      completed: this.completedCount,
      failed: this.failedCount,
    };
  }

  /**
   * 查找任务（包括当前任务和队列中的任务）
   */
  findTask(taskId: string): Task | undefined {
    if (this.currentTask?.id === taskId) {
      return this.currentTask;
    }
    return this.queue.find(t => t.id === taskId);
  }

  /**
   * 获取所有待处理任务
   */
  getPendingTasks(): Task[] {
    return [...this.queue];
  }

  /**
   * 清空队列
   */
  clear(): void {
    // 取消所有待处理任务
    for (const task of this.queue) {
      task.status = 'cancelled';
      task.completedAt = new Date();
      this.emit('task:cancelled', task);
    }
    
    this.queue = [];
    
    // 取消当前任务
    if (this.currentTask) {
      this.currentTask.status = 'cancelled';
      this.currentTask.completedAt = new Date();
      this.emit('task:cancelled', this.currentTask);
      this.currentTask = undefined;
    }
    
    this.running = false;
    this.processing = false;
    
    logger.info('TaskQueue', `Queue for agent ${this.agentId} cleared`);
    this.emit('queue:empty');
  }

  /**
   * 获取队列长度
   */
  get length(): number {
    return this.queue.length;
  }

  /**
   * 是否暂停
   */
  get isPaused(): boolean {
    return this.paused;
  }

  /**
   * 是否正在运行
   */
  get isRunning(): boolean {
    return this.running;
  }
}
