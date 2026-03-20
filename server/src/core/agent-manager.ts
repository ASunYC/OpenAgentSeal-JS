/**
 * AgentManager - Agent 管理类
 * 管理 Agent 池、任务队列、状态同步
 * 配置由 ConfigManager 提供
 */

import { EventEmitter } from 'events';
import { Agent } from '../agent';
import { TaskQueue } from './task-queue';
import { Task, TaskOptions } from './task';
import { logger } from '../utils/logger';
import { AgentConfig, configManager, ModelConfig } from './config-manager';
import { generateShortId } from '../utils/id-generator';

export type AgentStatus = 'idle' | 'thinking' | 'writing' | 'documenting' | 'speaking' | 'error';

export interface AgentStatusInfo {
  id: string;
  name: string;
  status: AgentStatus;
  currentTask?: string;
  avatar: string;
  position: { x: number; y: number };
  config: AgentConfig;
  queueStatus: {
    pending: number;
    running: boolean;
    completed: number;
    failed: number;
  };
}

export interface AgentInstance {
  agent: Agent;
  queue: TaskQueue;
  status: AgentStatus;
  currentTask?: Task;
  position: { x: number; y: number };
  velocity: { vx: number; vy: number };
  config: AgentConfig;
}

export class AgentManager extends EventEmitter {
  private agents: Map<string, AgentInstance> = new Map();

  constructor() {
    super();
    
    // 监听配置初始化事件
    configManager.on('config:initialized', (config) => {
      this.loadAgentsFromConfig();
    });
    
    // 监听配置更新事件
    configManager.on('config:updated', (config) => {
      this.syncAgentsWithConfig();
    });
    
    // 如果配置已经初始化，立即加载
    if (configManager.isInitialized()) {
      this.loadAgentsFromConfig();
    }
  }

  /**
   * 从配置加载 Agents
   */
  private loadAgentsFromConfig(): void {
    const agents = configManager.getAgents();
    if (!agents) {
      logger.warn('AgentManager', 'No agents config found');
      return;
    }

    // 清除现有 agents（保留运行中的任务）
    for (const [id, instance] of this.agents) {
      if (instance.queue.getStatus().running) {
        logger.warn('AgentManager', `Agent ${id} has running tasks, skipping removal`);
        continue;
      }
      instance.queue.clear();
      this.agents.delete(id);
    }

    // 加载配置中的 agents
    for (const agentConfig of agents) {
      if (agentConfig.enabled !== false) {
        try {
          this.createAgent(agentConfig);
        } catch (error) {
          logger.error('AgentManager', `Failed to create agent ${agentConfig.id}`, error);
        }
      }
    }

    logger.info('AgentManager', `Loaded ${this.agents.size} agents from config`);
  }

  /**
   * 同步 Agents 与配置
   */
  private syncAgentsWithConfig(): void {
    const agents = configManager.getAgents();
    if (!agents) return;

    const configAgentIds = new Set(agents.map(a => a.id));
    const currentAgentIds = new Set(this.agents.keys());

    // 删除配置中不存在的 agents
    for (const id of currentAgentIds) {
      if (!configAgentIds.has(id)) {
        const instance = this.agents.get(id);
        if (instance && !instance.queue.getStatus().running) {
          this.deleteAgent(id);
        }
      }
    }

    // 添加或更新配置中的 agents
    for (const agentConfig of agents) {
      if (currentAgentIds.has(agentConfig.id)) {
        // 更新现有 agent
        this.updateAgentConfig(agentConfig.id, agentConfig);
      } else if (agentConfig.enabled !== false) {
        // 创建新 agent
        try {
          this.createAgent(agentConfig);
        } catch (error) {
          logger.error('AgentManager', `Failed to create agent ${agentConfig.id}`, error);
        }
      }
    }
  }

  /**
   * 生成默认头像
   */
  private generateDefaultAvatar(): string {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="45" fill="#4a90d9"/>
      <circle cx="35" cy="40" r="8" fill="white"/>
      <circle cx="65" cy="40" r="8" fill="white"/>
      <circle cx="35" cy="40" r="4" fill="#333"/>
      <circle cx="65" cy="40" r="4" fill="#333"/>
      <path d="M 30 60 Q 50 75 70 60" stroke="white" stroke-width="3" fill="none"/>
      <rect x="20" y="20" width="10" height="15" fill="#333" rx="2"/>
      <rect x="70" y="20" width="10" height="15" fill="#333" rx="2"/>
    </svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
  }

  /**
   * 根据 modelId 获取模型配置
   */
  private getModelConfig(modelId: string): ModelConfig | undefined {
    // 首先尝试通过 ID 查找
    let modelConfig = configManager.getModelById(modelId);
    if (modelConfig) return modelConfig;
    
    // 如果找不到，尝试通过 key 查找（向后兼容）
    modelConfig = configManager.getModelByKey(modelId);
    if (modelConfig) return modelConfig;
    
    return undefined;
  }

  /**
   * 为 Agent 创建或更新模型配置
   * @param modelKey 模型键（如 minimax, openai）
   * @param modelConfig 模型配置
   * @returns 模型 ID
   */
  createOrUpdateModel(modelKey: string, modelConfig: Partial<ModelConfig> & { apiKey: string }): string {
    configManager.setModel(modelKey, modelConfig);
    const updatedModel = configManager.getModelByKey(modelKey);
    return updatedModel?.id || generateShortId();
  }

  /**
   * 创建 Agent
   */
  createAgent(config: AgentConfig): Agent {
    // 检查 ID 是否已存在
    if (this.agents.has(config.id)) {
      throw new Error(`Agent with id ${config.id} already exists`);
    }

    // 通过 modelId 获取模型配置
    const modelConfig = this.getModelConfig(config.modelId);
    if (!modelConfig) {
      logger.warn('AgentManager', `Model ${config.modelId} not found for agent ${config.id}`);
    }

    // 创建 Agent 实例
    const agentConfig = {
      provider: modelConfig?.protocol || 'anthropic',
      apiKey: modelConfig?.apiKey || '',
      apiBase: modelConfig?.apiBase || '',
      model: modelConfig?.model || '',
      temperature: config.temperature,
      maxTokens: config.maxTokens,
      maxSteps: config.maxSteps || 50,
      systemPrompt: config.systemPrompt,
      workspaceDir: config.workspaceDir || './workspace',
    };

    const agent = new Agent(agentConfig);
    
    // 创建任务队列
    const queue = new TaskQueue(config.id);
    
    // 设置队列事件监听
    this.setupQueueListeners(queue, config.id);
    
    // 生成随机位置（用于 Canvas 展示）
    const position = {
      x: Math.random() * 600 + 100,
      y: Math.random() * 400 + 100,
    };
    
    // 生成随机速度
    const velocity = {
      vx: (Math.random() - 0.5) * 2,
      vy: (Math.random() - 0.5) * 2,
    };

    // 保存 Agent 实例
    const instance: AgentInstance = {
      agent,
      queue,
      status: 'idle',
      position,
      velocity,
      config: {
        ...config,
        avatar: config.avatar || this.generateDefaultAvatar(),
      },
    };
    
    this.agents.set(config.id, instance);
    
    logger.info('AgentManager', `Agent ${config.id} created`, { name: config.name });
    this.emit('agent:created', { id: config.id, name: config.name });
    
    return agent;
  }

  /**
   * 设置队列事件监听
   */
  private setupQueueListeners(queue: TaskQueue, agentId: string): void {
    queue.on('task:execute', async (task: Task) => {
      const instance = this.agents.get(agentId);
      if (!instance) return;

      try {
        // 更新 Agent 状态
        this.updateAgentStatus(agentId, this.getTaskStatus(task.type));
        instance.currentTask = task;
        
        // 执行任务
        const result = await this.executeTask(instance.agent, task);
        
        // 标记任务完成
        queue.completeTask(task.id, result);
        
        // 更新 Agent 状态为空闲
        this.updateAgentStatus(agentId, 'idle');
        instance.currentTask = undefined;
        
      } catch (error) {
        queue.failTask(task.id, error instanceof Error ? error.message : String(error));
        this.updateAgentStatus(agentId, 'error');
        instance.currentTask = undefined;
      }
    });

    queue.on('task:completed', (task: Task) => {
      this.emit('task:completed', { agentId, task });
    });

    queue.on('task:failed', (task: Task, error: any) => {
      this.emit('task:failed', { agentId, task, error });
    });
  }

  /**
   * 根据任务类型获取 Agent 状态
   */
  private getTaskStatus(taskType: string): AgentStatus {
    switch (taskType) {
      case 'chat':
        return 'speaking';
      case 'generate_code':
        return 'writing';
      case 'generate_doc':
        return 'documenting';
      case 'cot':
        return 'thinking';
      default:
        return 'thinking';
    }
  }

  /**
   * 执行任务
   */
  private async executeTask(agent: Agent, task: Task): Promise<any> {
    switch (task.type) {
      case 'chat':
        return await agent.run(task.payload.message);
      case 'execute_tool':
        return { success: true };
      case 'cot':
        return { success: true };
      default:
        throw new Error(`Unknown task type: ${task.type}`);
    }
  }

  /**
   * 更新 Agent 状态
   */
  private updateAgentStatus(agentId: string, status: AgentStatus): void {
    const instance = this.agents.get(agentId);
    if (!instance) return;

    instance.status = status;
    this.emit('agent:status', { agentId, status });
  }

  /**
   * 删除 Agent
   */
  deleteAgent(agentId: string): boolean {
    const instance = this.agents.get(agentId);
    if (!instance) {
      return false;
    }

    // 清空任务队列
    instance.queue.clear();
    
    // 移除 Agent
    this.agents.delete(agentId);
    
    logger.info('AgentManager', `Agent ${agentId} deleted`);
    this.emit('agent:deleted', { id: agentId });
    
    return true;
  }

  /**
   * 获取 Agent
   */
  getAgent(agentId: string): Agent | undefined {
    const instance = this.agents.get(agentId);
    return instance?.agent;
  }

  /**
   * 获取 Agent 实例
   */
  getAgentInstance(agentId: string): AgentInstance | undefined {
    return this.agents.get(agentId);
  }

  /**
   * 获取所有 Agent 状态
   */
  getAllAgents(): AgentStatusInfo[] {
    const statuses: AgentStatusInfo[] = [];
    
    for (const [id, instance] of this.agents) {
      const queueStatus = instance.queue.getStatus();
      
      statuses.push({
        id,
        name: instance.config.name,
        status: instance.status,
        currentTask: instance.currentTask?.id,
        avatar: instance.config.avatar || this.generateDefaultAvatar(),
        position: instance.position,
        config: instance.config,
        queueStatus: {
          pending: queueStatus.pending,
          running: queueStatus.running,
          completed: queueStatus.completed,
          failed: queueStatus.failed,
        },
      });
    }
    
    return statuses;
  }

  /**
   * 获取 Agent 状态
   */
  getAgentStatus(agentId: string): AgentStatusInfo | undefined {
    const instance = this.agents.get(agentId);
    if (!instance) return undefined;

    const queueStatus = instance.queue.getStatus();
    
    return {
      id: agentId,
      name: instance.config.name,
      status: instance.status,
      currentTask: instance.currentTask?.id,
      avatar: instance.config.avatar || this.generateDefaultAvatar(),
      position: instance.position,
      config: instance.config,
      queueStatus: {
        pending: queueStatus.pending,
        running: queueStatus.running,
        completed: queueStatus.completed,
        failed: queueStatus.failed,
      },
    };
  }

  /**
   * 提交任务
   */
  submitTask(agentId: string, options: Omit<TaskOptions, 'agentId'>): Task | undefined {
    const instance = this.agents.get(agentId);
    if (!instance) {
      logger.warn('AgentManager', `Agent ${agentId} not found for task submission`);
      return undefined;
    }

    const task = instance.queue.enqueue({
      ...options,
      agentId,
    });

    logger.info('AgentManager', `Task ${task.id} submitted to agent ${agentId}`);
    this.emit('task:submitted', { agentId, task });
    
    return task;
  }

  /**
   * 更新 Agent 位置
   */
  updateAgentPosition(agentId: string, x: number, y: number): boolean {
    const instance = this.agents.get(agentId);
    if (!instance) return false;

    instance.position = { x, y };
    this.emit('agent:position', { agentId, x, y });
    
    return true;
  }

  /**
   * 更新 Agent 配置
   */
  updateAgentConfig(agentId: string, config: Partial<AgentConfig>): boolean {
    const instance = this.agents.get(agentId);
    if (!instance) return false;

    instance.config = { ...instance.config, ...config };
    
    // 通过 modelId 获取新的模型配置并更新 Agent
    const modelConfig = this.getModelConfig(config.modelId || instance.config.modelId);
    if (modelConfig) {
      instance.agent.updateConfig({
        provider: modelConfig.protocol,
        apiKey: modelConfig.apiKey,
        apiBase: modelConfig.apiBase,
        model: modelConfig.model,
        temperature: config.temperature || instance.config.temperature,
        maxTokens: config.maxTokens || instance.config.maxTokens,
        maxSteps: config.maxSteps || instance.config.maxSteps,
        systemPrompt: config.systemPrompt || instance.config.systemPrompt,
      });
    }

    this.emit('agent:updated', { agentId, config: instance.config });
    
    return true;
  }

  /**
   * 获取任务队列
   */
  getTaskQueue(agentId: string): TaskQueue | undefined {
    const instance = this.agents.get(agentId);
    return instance?.queue;
  }

  /**
   * 获取所有 Agent ID
   */
  getAgentIds(): string[] {
    return Array.from(this.agents.keys());
  }

  /**
   * Agent 数量
   */
  get count(): number {
    return this.agents.size;
  }
}

// 导出单例
export const agentManager = new AgentManager();