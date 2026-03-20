/**
 * ConfigManager - 配置管理器
 * 配置由 Vue 前端加载并通过 API 传入，Server 端只负责接收和缓存
 */

import { EventEmitter } from 'events';
import { logger } from '../utils/logger';
import { generateShortId } from '../utils/id-generator';

// 配置类型定义（与 Vue 前端保持一致）
export interface UserConfig {
  name: string;
  email: string;
  avatar: string;
  language: 'zh-CN' | 'en-US';
}

export interface ModelConfig {
  id: string;  // 唯一模型 ID（8 位短字符串）
  provider: string;  // 模型提供商 ID
  apiKey: string;
  apiBase: string;
  model: string;
  protocol: 'openai' | 'anthropic';
}

export interface ModelsConfig {
  [key: string]: ModelConfig;
}

export interface AgentConfig {
  id: string;
  name: string;
  avatar?: string;
  systemPrompt?: string;
  modelId: string;  // 引用 models 中的模型 ID
  temperature?: number;
  maxTokens?: number;
  maxSteps?: number;
  enabled?: boolean;
  createdAt?: string;
  workspaceDir?: string;
  description?: string;
}

export interface SystemConfig {
  logLevel: 'debug' | 'info' | 'warn' | 'error';
  maxLogDays: number;
}

export interface Config {
  version: number;
  user: UserConfig;
  models: ModelsConfig;  // 系统级大模型配置
  defaultModel?: string;  // 默认使用的模型 ID
  agents: AgentConfig[];
  system: SystemConfig;
}

export class ConfigManager extends EventEmitter {
  private config: Config | null = null;
  private initialized: boolean = false;

  constructor() {
    super();
  }

  /**
   * 初始化配置（由前端通过 API 传入）
   */
  initialize(config: Config): void {
    this.config = { ...config };
    this.initialized = true;
    
    // 应用系统配置
    this.applySystemConfig(config.system);
    
    // 打印详细的 LLM 配置信息
    console.log('\n========== LLM 配置信息 ==========');
    console.log('默认模型:', config.defaultModel);
    console.log('模型列表:');
    for (const [key, model] of Object.entries(config.models || {})) {
      console.log(`  [${key}]:`);
      console.log(`    - ID: ${model.id}`);
      console.log(`    - Provider: ${model.provider}`);
      console.log(`    - Model: ${model.model}`);
      console.log(`    - Protocol: ${model.protocol}`);
      console.log(`    - API Base: ${model.apiBase}`);
      console.log(`    - API Key: ${model.apiKey ? model.apiKey.substring(0, 10) + '...' : '(空)'}`);
    }
    console.log('=================================\n');
    
    this.emit('config:initialized', this.config);
    logger.info('ConfigManager', 'Config initialized from frontend');
  }

  /**
   * 更新完整配置
   */
  updateConfig(config: Config): void {
    const oldConfig = this.config;
    this.config = { ...config };
    
    // 检查系统配置是否变化
    if (oldConfig && JSON.stringify(oldConfig.system) !== JSON.stringify(config.system)) {
      this.applySystemConfig(config.system);
    }
    
    this.emit('config:updated', this.config);
    logger.info('ConfigManager', 'Config updated');
  }

  /**
   * 应用系统配置
   */
  private applySystemConfig(systemConfig: SystemConfig): void {
    // 更新日志级别
    if (systemConfig.logLevel) {
      process.env.LOG_LEVEL = systemConfig.logLevel;
      logger.info('ConfigManager', `Log level set to: ${systemConfig.logLevel}`);
    }
  }

  /**
   * 获取完整配置
   */
  getConfig(): Config | null {
    return this.config ? { ...this.config } : null;
  }

  /**
   * 检查是否已初始化
   */
  isInitialized(): boolean {
    return this.initialized;
  }

  /**
   * 获取用户配置
   */
  getUserConfig(): UserConfig | null {
    return this.config ? { ...this.config.user } : null;
  }

  /**
   * 更新用户配置
   */
  updateUserConfig(userConfig: Partial<UserConfig>): void {
    if (!this.config) {
      throw new Error('Config not initialized');
    }
    
    this.config.user = { ...this.config.user, ...userConfig };
    this.emit('user:updated', this.config.user);
  }

  /**
   * 获取所有模型配置
   */
  getModels(): ModelsConfig | null {
    return this.config ? { ...this.config.models } : null;
  }

  /**
   * 获取单个模型配置
   */
  getModel(modelId: string): ModelConfig | undefined {
    return this.config?.models[modelId] ? { ...this.config.models[modelId] } : undefined;
  }

  /**
   * 添加/更新模型配置
   * @param modelKey 模型键（如 minimax, openai）
   * @param modelConfig 模型配置（可选包含 id，如果不提供则自动生成）
   */
  setModel(modelKey: string, modelConfig: Partial<ModelConfig> & { apiKey: string }): void {
    if (!this.config) {
      throw new Error('Config not initialized');
    }
    
    if (!this.config.models) {
      this.config.models = {};
    }
    
    // 如果是新模型或没有 id，生成新 ID
    const existingModel = this.config.models[modelKey];
    const modelId = modelConfig.id || existingModel?.id || generateShortId();
    
    this.config.models[modelKey] = {
      id: modelId,
      provider: modelConfig.provider || modelId,
      apiKey: modelConfig.apiKey,
      apiBase: modelConfig.apiBase || '',
      model: modelConfig.model || '',
      protocol: modelConfig.protocol || 'anthropic'
    };
    this.emit('model:updated', { modelId: modelKey, config: this.config.models[modelKey] });
  }

  /**
   * 通过模型 ID 获取模型配置
   */
  getModelById(modelId: string): ModelConfig | undefined {
    if (!this.config?.models) return undefined;
    
    for (const [key, config] of Object.entries(this.config.models)) {
      if (config.id === modelId) {
        return { ...config };
      }
    }
    return undefined;
  }

  /**
   * 通过模型键获取模型配置
   */
  getModelByKey(modelKey: string): ModelConfig | undefined {
    return this.config?.models[modelKey] ? { ...this.config.models[modelKey] } : undefined;
  }

  /**
   * 删除模型配置
   */
  deleteModel(modelId: string): boolean {
    if (!this.config || !this.config.models) {
      return false;
    }
    
    if (this.config.models[modelId]) {
      delete this.config.models[modelId];
      this.emit('model:deleted', { modelId });
      return true;
    }
    return false;
  }

  /**
   * 获取默认模型 ID
   */
  getDefaultModel(): string | null {
    return this.config?.defaultModel || null;
  }

  /**
   * 设置默认模型
   */
  setDefaultModel(modelId: string): void {
    if (!this.config) {
      throw new Error('Config not initialized');
    }
    
    this.config.defaultModel = modelId;
    this.emit('defaultModel:changed', modelId);
  }

  /**
   * 获取所有 Agent 配置
   */
  getAgents(): AgentConfig[] | null {
    return this.config ? this.config.agents.map(agent => ({ ...agent })) : null;
  }

  /**
   * 获取单个 Agent 配置
   */
  getAgent(agentId: string): AgentConfig | undefined {
    return this.config?.agents.find(agent => agent.id === agentId);
  }

  /**
   * 添加 Agent 配置
   */
  addAgent(agentConfig: AgentConfig): void {
    if (!this.config) {
      throw new Error('Config not initialized');
    }
    
    if (this.config.agents.find(agent => agent.id === agentConfig.id)) {
      throw new Error(`Agent with id ${agentConfig.id} already exists`);
    }
    
    this.config.agents.push({ ...agentConfig });
    this.emit('agent:added', agentConfig);
  }

  /**
   * 更新 Agent 配置
   */
  updateAgent(agentId: string, agentConfig: Partial<AgentConfig>): void {
    if (!this.config) {
      throw new Error('Config not initialized');
    }
    
    const index = this.config.agents.findIndex(agent => agent.id === agentId);
    if (index === -1) {
      throw new Error(`Agent with id ${agentId} not found`);
    }
    
    this.config.agents[index] = { ...this.config.agents[index], ...agentConfig };
    this.emit('agent:updated', { agentId, config: this.config.agents[index] });
  }

  /**
   * 删除 Agent 配置
   */
  deleteAgent(agentId: string): boolean {
    if (!this.config) {
      return false;
    }
    
    const index = this.config.agents.findIndex(agent => agent.id === agentId);
    if (index !== -1) {
      this.config.agents.splice(index, 1);
      this.emit('agent:deleted', { agentId });
      return true;
    }
    return false;
  }

  /**
   * 获取系统配置
   */
  getSystemConfig(): SystemConfig | null {
    return this.config ? { ...this.config.system } : null;
  }

  /**
   * 更新系统配置
   */
  updateSystemConfig(systemConfig: Partial<SystemConfig>): void {
    if (!this.config) {
      throw new Error('Config not initialized');
    }
    
    this.config.system = { ...this.config.system, ...systemConfig };
    this.applySystemConfig(this.config.system);
    this.emit('system:updated', this.config.system);
  }

  /**
   * 重置配置
   */
  reset(): void {
    this.config = null;
    this.initialized = false;
    this.emit('config:reset');
    logger.info('ConfigManager', 'Config reset');
  }
}

// 导出单例
export const configManager = new ConfigManager();