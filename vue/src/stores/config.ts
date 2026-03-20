import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export interface UserConfig {
  name: string
  email: string
  avatar: string
  language: 'zh-CN' | 'en-US'
}

export type ProtocolType = 'openai' | 'anthropic'

export interface ModelConfig {
  id: string  // 唯一模型 ID（8 位短字符串）
  provider: string  // 供应商名称（如 minimax、openai、anthropic 等）
  apiKey: string
  apiBase: string
  model: string
  protocol: ProtocolType
}

export interface ModelsConfig {
  [key: string]: ModelConfig
}

/**
 * 旧版 Agent 配置（包含 modelConfig）
 * 用于配置迁移
 */
export interface OldAgentConfig extends AgentConfig {
  modelConfig?: {
    apiKey?: string
    apiBase?: string
    model?: string
    protocol: ProtocolType
  }
}

export interface AgentConfig {
  id: string
  name: string
  avatar?: string
  systemPrompt?: string
  modelId: string  // 引用 models 中的模型 ID
  temperature?: number
  maxTokens?: number
  maxSteps?: number
  enabled?: boolean
  createdAt?: string
  workspaceDir?: string
  description?: string
}

export interface SessionConfig {
  useCoT: boolean  // 是否启用 CoT 思维链模式
  maxHistory: number
  autoSave: boolean
}

export interface SystemConfig {
  logLevel: 'debug' | 'info' | 'warn' | 'error'
  maxLogDays: number
}

export interface AppConfig {
  version: number
  user: UserConfig
  models: ModelsConfig  // 系统级大模型配置
  defaultModel?: string  // 默认使用的模型 ID（向后兼容）
  defaultAgent?: string  // 默认使用的 Agent ID
  agents: AgentConfig[]
  system: SystemConfig
  session: SessionConfig
}

// Config version - increment when default config changes
const CONFIG_VERSION = 5

const defaultConfig: AppConfig = {
  version: CONFIG_VERSION,
  user: {
    name: '',
    email: '',
    avatar: '',
    language: 'zh-CN'
  },
  models: {
    minimax: {
      id: 'minimax',  // 向后兼容，使用 key 作为 id
      provider: 'minimax',
      apiKey: '',
      apiBase: 'https://api.minimaxi.com/anthropic',
      model: 'MiniMax-M2.5',
      protocol: 'anthropic'
    },
    openai: {
      id: 'openai',  // 向后兼容，使用 key 作为 id
      provider: 'openai',
      apiKey: '',
      apiBase: 'https://api.openai.com/v1',
      model: 'gpt-4',
      protocol: 'openai'
    }
  },
  defaultModel: 'minimax',
  agents: [
    {
      id: 'admin',
      name: '管理员助手',
      avatar: 'admin',
      description: '系统管理员智能体',
      systemPrompt: '你是一个专业的系统管理员助手，可以帮助用户管理系统配置、查看日志、分析系统状态等任务。你擅长使用各种系统工具来完成用户交代的任务。',
      modelId: 'minimax',
      createdAt: new Date().toISOString(),
      enabled: true
    },
    {
      id: 'default-agent',
      name: '默认助手',
      avatar: 'default',
      description: '默认 AI 助手',
      systemPrompt: '你是一个 helpful 的 AI 助手，可以帮助用户完成各种任务。',
      modelId: 'minimax',
      createdAt: new Date().toISOString(),
      enabled: true
    }
  ],
  system: {
    logLevel: 'info',
    maxLogDays: 30
  },
  session: {
    useCoT: true,  // 默认启用 CoT 模式
    maxHistory: 50,
    autoSave: true
  }
}

export const useConfigStore = defineStore('config', () => {
  // State
  const config = ref<AppConfig>({ ...defaultConfig })
  const isLoading = ref(false)
  const error = ref<string | null>(null)
  const isLoaded = ref(false)  // 标记配置是否已加载完成

  // Getters
  const currentModelConfig = computed(() => {
    // 从默认模型的 modelId 中获取配置
    const defaultModelId = config.value.defaultModel || 'minimax'
    return config.value.models[defaultModelId]
  })
  
  const hasApiKey = computed(() => {
    const defaultModelId = config.value.defaultModel || 'minimax'
    const model = config.value.models[defaultModelId]
    return !!model?.apiKey
  })

  // Actions
  async function loadConfig() {
    isLoading.value = true
    error.value = null
    
    try {
      // Load config from config.json (source of truth for default config)
      let jsonConfig: Partial<AppConfig> | null = null
      try {
        // Add timestamp to bypass browser cache
        const response = await fetch(`/config/config.json?t=${Date.now()}`, {
          cache: 'no-cache'
        })
        if (response.ok) {
          jsonConfig = await response.json()
          console.log('[Config] Loaded config.json from server')
        }
      } catch (fetchError) {
        console.warn('[Config] Failed to fetch config.json, using localStorage only')
      }

      // Load from localStorage
      const savedConfig = localStorage.getItem('open-agent-seal-config')
      
      console.log('[Config] localStorage content:', savedConfig ? 'exists' : 'empty')
      console.log('[Config] jsonConfig loaded:', jsonConfig ? 'yes' : 'no')
      
      if (savedConfig) {
        const parsed = JSON.parse(savedConfig)
        console.log('[Config] Using localStorage path')
        console.log('[Config] parsed.version:', parsed.version)
        
        // Check if config.json has newer version or changes
        if (jsonConfig) {
          const jsonVersion = jsonConfig.version || 0
          const localVersion = parsed.version || 0
          
          console.log('[Config] jsonVersion:', jsonVersion, 'localVersion:', localVersion)
          
          if (jsonVersion > localVersion) {
            console.log(`[Config] config.json version (${jsonVersion}) is newer than localStorage (${localVersion}), updating...`)
            // Merge: use config.json as base, preserve user-specific data (API keys, user info)
            config.value = mergeWithLocalConfig(jsonConfig, parsed)
            saveConfig()
            return
          } else if (jsonVersion === localVersion) {
            // Same version, check if there are any structural changes by comparing hashes
            const jsonHash = simpleHash(JSON.stringify(jsonConfig))
            const localHash = simpleHash(JSON.stringify(parsed))
            
            if (jsonHash !== localHash) {
              console.log('[Config] config.json has changes, merging...')
              config.value = mergeWithLocalConfig(jsonConfig, parsed)
              saveConfig()
              return
            }
          }
        }
        
        // Use localStorage config (with migration if needed)
        if (!parsed.version || parsed.version < CONFIG_VERSION) {
          console.log('[Config] Migrating old config...')
          config.value = migrateConfig(parsed)
          saveConfig()
          return
        }
        
        console.log('[Config] Merging localStorage with defaults')
        config.value = mergeConfig(defaultConfig, parsed)
        return
      }

      // No localStorage, use config.json or defaults
      console.log('[Config] No localStorage, using config.json')
      if (jsonConfig) {
        console.log('[Config] jsonConfig.models:', JSON.stringify(jsonConfig.models, null, 2))
        console.log('[Config] jsonConfig.session:', jsonConfig.session)
        console.log('[Config] defaultConfig.session:', defaultConfig.session)
        config.value = mergeConfig(defaultConfig, jsonConfig)
        console.log('[Config] After merge, config.session:', config.value.session)
        console.log('[Config] After merge, config.models:', JSON.stringify(config.value.models, null, 2))
        saveConfig()
        return
      }
      
      console.log('[Config] No config.json either, using defaults')
      config.value = { ...defaultConfig }
    } catch (err) {
      console.error('Failed to load config:', err)
      error.value = 'Failed to load configuration'
    } finally {
      isLoading.value = false
      isLoaded.value = true  // 标记配置已加载完成
      console.log('[Config] loadConfig completed, isLoaded = true')
    }
  }

  /**
   * Migrate old config to new version, preserving API keys
   * 将旧结构的 modelConfig 合并到 models 中，agents 使用 modelId 引用
   */
  function migrateConfig(oldConfig: Partial<AppConfig & { agents?: OldAgentConfig[] }>): AppConfig {
    const migrated: AppConfig = { ...defaultConfig }
    
    // Preserve user settings
    if (oldConfig.user) {
      migrated.user = { ...defaultConfig.user, ...oldConfig.user }
    }
    
    // Preserve system and session settings
    if (oldConfig.system) {
      migrated.system = { ...defaultConfig.system, ...oldConfig.system }
    }
    if (oldConfig.session) {
      migrated.session = { ...defaultConfig.session, ...oldConfig.session }
    }
    
    // 迁移旧结构：从 agents 的 modelConfig 中提取到 models
    const oldAgents = oldConfig.agents || []
    const models: ModelsConfig = {}
    const newAgents: AgentConfig[] = []
    
    for (const oldAgent of oldAgents) {
      // 如果 agent 有 modelConfig，提取到 models 中
      const oldAgentWithModelConfig = oldAgent as OldAgentConfig
      if (oldAgentWithModelConfig.modelConfig) {
        const modelId = oldAgent.id // 使用 agent id 作为 modelId
        models[modelId] = {
          id: modelId,
          provider: modelId, // 使用 modelId 作为默认 provider
          apiKey: oldAgentWithModelConfig.modelConfig.apiKey || '',
          apiBase: oldAgentWithModelConfig.modelConfig.apiBase || '',
          model: oldAgentWithModelConfig.modelConfig.model || '',
          protocol: oldAgentWithModelConfig.modelConfig.protocol
        }
        
        // 创建新 agent，使用 modelId 引用
        newAgents.push({
          id: oldAgent.id,
          name: oldAgent.name,
          avatar: oldAgent.avatar,
          description: oldAgent.description,
          systemPrompt: oldAgent.systemPrompt,
          modelId: modelId,
          temperature: oldAgent.temperature,
          maxTokens: oldAgent.maxTokens,
          maxSteps: oldAgent.maxSteps,
          enabled: oldAgent.enabled,
          createdAt: oldAgent.createdAt,
          workspaceDir: oldAgent.workspaceDir
        })
      } else if (oldAgent.modelId) {
        // 如果已经是新结构，直接使用
        newAgents.push(oldAgent as AgentConfig)
      }
    }
    
    // 如果提取到了 models，使用它们；否则使用默认 models
    if (Object.keys(models).length > 0) {
      migrated.models = { ...defaultConfig.models, ...models }
    }
    
    // 如果提取到了 agents，使用它们；否则使用默认 agents
    if (newAgents.length > 0) {
      migrated.agents = newAgents
    }
    
    // 设置默认模型
    migrated.defaultModel = oldConfig.defaultModel || newAgents[0]?.modelId || 'minimax'
    
    return migrated
  }

  /**
   * Simple hash function for string comparison
   */
  function simpleHash(str: string): number {
    let hash = 0
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i)
      hash = ((hash << 5) - hash) + char
      hash = hash & hash
    }
    return hash
  }

  /**
   * Merge config.json with localStorage config
   * Uses config.json as base, preserves user-specific data (API keys, user info)
   * Priority: localStorage non-empty API key > config.json API key > default
   */
  function mergeWithLocalConfig(jsonConfig: Partial<AppConfig>, localConfig: Partial<AppConfig>): AppConfig {    
    const merged: AppConfig = {
      version: jsonConfig.version || CONFIG_VERSION,
      user: { ...jsonConfig.user, ...localConfig.user },
      models: {}, // Start empty, will be filled below
      defaultModel: jsonConfig.defaultModel || defaultConfig.defaultModel,
      agents: jsonConfig.agents || defaultConfig.agents,
      system: { ...jsonConfig.system, ...localConfig.system },
      session: { ...jsonConfig.session, ...localConfig.session }
    }

    // Merge models with proper priority
    // 1. Start with config.json models as base
    for (const [key, jsonModel] of Object.entries(jsonConfig.models || {})) {
      // Create a complete model object with all required fields
      merged.models[key] = {
        id: jsonModel.id || key,
        provider: jsonModel.provider || key,
        apiKey: jsonModel.apiKey || '',
        apiBase: jsonModel.apiBase || '',
        model: jsonModel.model || '',
        protocol: jsonModel.protocol || 'anthropic'
      }
    }

    // 2. Apply localStorage models (only for non-empty API keys or user-modified fields)
    for (const [key, localModel] of Object.entries(localConfig.models || {})) {
      if (!merged.models[key]) {
        // Model only exists in localStorage, add it with complete structure
        merged.models[key] = {
          id: localModel.id || key,
          provider: localModel.provider || key,
          apiKey: localModel.apiKey || '',
          apiBase: localModel.apiBase || '',
          model: localModel.model || '',
          protocol: localModel.protocol || 'anthropic'
        }
      } else {
        // Model exists in both - merge with priority
        const jsonModel = jsonConfig.models?.[key]
        
        // Only use localStorage API key if it's non-empty
        if (localModel.apiKey && localModel.apiKey.trim() !== '') {
          merged.models[key].apiKey = localModel.apiKey
          console.log(`[Config] Using localStorage API key for ${key}`)
        } else if (jsonModel?.apiKey && jsonModel.apiKey.trim() !== '') {
          // Use config.json API key if localStorage is empty
          merged.models[key].apiKey = jsonModel.apiKey
          console.log(`[Config] Using config.json API key for ${key}`)
        }
        
        // Preserve other user settings from localStorage (with null checks)
        merged.models[key].apiBase = localModel.apiBase || jsonModel?.apiBase || merged.models[key].apiBase
        merged.models[key].model = localModel.model || jsonModel?.model || merged.models[key].model
        merged.models[key].protocol = localModel.protocol || jsonModel?.protocol || merged.models[key].protocol
        merged.models[key].provider = localModel.provider || jsonModel?.provider || merged.models[key].provider
      }
    }

    console.log('[Config] Merged models:', JSON.stringify(merged.models.length, null, 2))
    return merged
  }

  /**
   * Merge config with defaults
   * Deep merge models to ensure all fields are present
   * For session settings, use loaded config (config.json or localStorage) to preserve user preferences
   */
  function mergeConfig(defaults: AppConfig, loaded: Partial<AppConfig>): AppConfig {
    const merged: AppConfig = {
      version: loaded.version || defaults.version,
      user: { ...defaults.user, ...loaded.user },
      models: { ...defaults.models }, // Start with defaults
      defaultModel: loaded.defaultModel || defaults.defaultModel,
      agents: [...defaults.agents], // Start with defaults array
      system: { ...defaults.system, ...loaded.system },
      // For session, use loaded config if available, otherwise use defaults
      // This ensures config.json's useCoT setting is preserved
      session: loaded.session ? { ...defaults.session, ...loaded.session } : defaults.session
    }

    // Deep merge models - loaded config overrides defaults
    if (loaded.models) {
      for (const [key, loadedModel] of Object.entries(loaded.models)) {
        if (merged.models[key]) {
          // Merge with default to ensure all fields exist
          merged.models[key] = {
            id: loadedModel.id || key,
            provider: loadedModel.provider || key,
            apiKey: loadedModel.apiKey || '',
            apiBase: loadedModel.apiBase || '',
            model: loadedModel.model || '',
            protocol: loadedModel.protocol || 'anthropic'
          }
        } else {
          // Add new model from loaded config
          merged.models[key] = {
            id: loadedModel.id || key,
            provider: loadedModel.provider || key,
            apiKey: loadedModel.apiKey || '',
            apiBase: loadedModel.apiBase || '',
            model: loadedModel.model || '',
            protocol: loadedModel.protocol || 'anthropic'
          }
        }
      }
    }

    // Merge agents - loaded config overrides defaults (preserves systemPrompt from config.json)
    if (loaded.agents && loaded.agents.length > 0) {
      // For each agent in loaded config, merge with default agent of same id
      const defaultAgentsMap = new Map(defaults.agents.map(a => [a.id, a]))
      const mergedAgents: AgentConfig[] = []
      
      for (const loadedAgent of loaded.agents) {
        const defaultAgent = defaultAgentsMap.get(loadedAgent.id)
        if (defaultAgent) {
          // Merge: loaded config overrides defaults (including systemPrompt)
          mergedAgents.push({
            ...defaultAgent,
            ...loadedAgent
          })
        } else {
          // New agent not in defaults, add as is
          mergedAgents.push(loadedAgent)
        }
      }
      
      merged.agents = mergedAgents
    }

    return merged
  }

  function saveConfig() {
    try {
      localStorage.setItem('open-agent-seal-config', JSON.stringify(config.value))
    } catch (err) {
      console.error('Failed to save config:', err)
    }
  }

  function updateUser(user: Partial<UserConfig>) {
    config.value.user = { ...config.value.user, ...user }
    saveConfig()
  }

  /**
   * 生成 8 位短 ID
   */
  function generateShortId(): string {
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
    let result = ''
    for (let i = 0; i < 8; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length))
    }
    return result
  }

  /**
   * 获取模型配置（通过 key）
   */
  function getModelConfig(modelKey: string): ModelConfig | undefined {
    return config.value.models[modelKey]
  }

  /**
   * 通过 ID 获取模型配置
   */
  function getModelConfigById(modelId: string): ModelConfig | undefined {
    // 首先尝试通过 ID 查找
    for (const [, model] of Object.entries(config.value.models)) {
      if (model.id === modelId) {
        return model
      }
    }
    // 如果找不到，尝试通过 key 查找（向后兼容）
    return config.value.models[modelId]
  }

  /**
   * 更新模型配置
   * @param modelKey 模型键（如 minimax, openai）
   * @param modelConfig 模型配置（可选包含 id，如果不提供则使用现有 id 或生成新 id）
   */
  function updateModelConfig(modelKey: string, modelConfig: Partial<ModelConfig> & { apiKey: string }) {
    // Ensure apiBase has protocol prefix if provided
    if (modelConfig.apiBase) {
      let apiBase = modelConfig.apiBase
      if (!apiBase.startsWith('http://') && !apiBase.startsWith('https://')) {
        apiBase = 'https://' + apiBase
      }
      modelConfig.apiBase = apiBase
    }
    
    const existingModel = config.value.models[modelKey]
    const modelId = modelConfig.id || existingModel?.id || generateShortId()
    
    config.value.models[modelKey] = {
      id: modelId,
      provider: modelConfig.provider || modelKey,
      apiKey: modelConfig.apiKey,
      apiBase: modelConfig.apiBase || '',
      model: modelConfig.model || '',
      protocol: modelConfig.protocol || 'anthropic'
    }
    saveConfig()
  }

  /**
   * 添加新模型配置
   * @param modelKey 模型键（如 minimax, openai）
   * @param modelConfig 模型配置
   * @returns 模型 ID
   */
  function addModel(modelKey: string, modelConfig: ModelConfig): string {
    const modelId = modelConfig.id || generateShortId()
    config.value.models[modelKey] = {
      ...modelConfig,
      id: modelId
    }
    saveConfig()
    return modelId
  }

  /**
   * 删除模型配置
   */
  function deleteModel(modelKey: string) {
    delete config.value.models[modelKey]
    saveConfig()
  }

  function setDefaultModel(modelId: string) {
    config.value.defaultModel = modelId
    saveConfig()
  }

  /**
   * 获取 agent 使用的模型配置（通过 agent 的 modelId）
   */
  function getAgentModelConfig(agentId: string): ModelConfig | undefined {
    const agent = config.value.agents.find(a => a.id === agentId)
    if (!agent) return undefined
    return getModelConfigById(agent.modelId)
  }

  /**
   * 更新 agent 的 modelId
   */
  function updateAgentModelId(agentId: string, modelId: string) {
    const agentIndex = config.value.agents.findIndex(a => a.id === agentId)
    if (agentIndex !== -1) {
      config.value.agents[agentIndex].modelId = modelId
      saveConfig()
    }
  }

  function resetConfig() {
    config.value = { ...defaultConfig }
    saveConfig()
  }

  // Agent management
  function addAgent(agent: Omit<AgentConfig, 'id' | 'createdAt'>) {
    const newAgent: AgentConfig = {
      ...agent,
      id: `agent-${Date.now()}`,
      createdAt: new Date().toISOString()
    }
    config.value.agents.push(newAgent)
    saveConfig()
  }

  function removeAgent(index: number) {
    config.value.agents.splice(index, 1)
    saveConfig()
  }

  function toggleAgent(index: number) {
    const agent = config.value.agents[index]
    if (agent) {
      agent.enabled = !agent.enabled
      saveConfig()
    }
  }

  function updateAgent(index: number, updates: Partial<AgentConfig>) {
    if (config.value.agents[index]) {
      config.value.agents[index] = { ...config.value.agents[index], ...updates }
      saveConfig()
    }
  }

  function toggleCoT() {
    config.value.session.useCoT = !config.value.session.useCoT
    saveConfig()
  }

  // Initialize on store creation
  loadConfig()

  /**
   * Initialize config on server side
   * 等待配置加载完成后再发送到服务端
   */
  async function initializeServerConfig() {
    try {
      // 等待配置加载完成
      if (!isLoaded.value) {
        console.log('[Config] Waiting for config to load before initializing server...');
        await new Promise<void>((resolve) => {
          const checkLoaded = () => {
            if (isLoaded.value) {
              resolve();
            } else {
              setTimeout(checkLoaded, 100);
            }
          };
          checkLoaded();
        });
        console.log('[Config] Config loaded, proceeding with server initialization');
      }
      
      // 打印要发送的配置信息
      console.log('\n========== 发送到服务端的配置 ==========');
      console.log('默认模型:', config.value.defaultModel, '模型数量:', Object.keys(config.value.models).length);

      const payload = {
        version: config.value.version,
        user: config.value.user,
        models: config.value.models,
        defaultModel: config.value.defaultModel,
        agents: config.value.agents,
        system: config.value.system,
        session: config.value.session
      };
      
      const response = await fetch('/api/config/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      
      if (response.ok) {
        const result = await response.json()
        console.log('[Config] Server config initialized:', result)
        return result
      } else {
        const error = await response.json()
        console.error('[Config] Failed to initialize server config:', error)
        throw new Error(error.error || 'Failed to initialize server config')
      }
    } catch (err) {
      console.error('[Config] Error initializing server config:', err)
      throw err
    }
  }

  return {
    config,
    isLoading,
    isLoaded,  // 导出 isLoaded 状态
    error,
    currentModelConfig,
    hasApiKey,
    loadConfig,
    saveConfig,
    updateUser,
    getModelConfig,
    getModelConfigById,  // 导出通过 ID 获取模型配置的函数
    updateModelConfig,
    addModel,
    deleteModel,
    setDefaultModel,
    getAgentModelConfig,
    updateAgentModelId,
    resetConfig,
    addAgent,
    removeAgent,
    toggleAgent,
    updateAgent,
    toggleCoT,
    initializeServerConfig
  }
})
