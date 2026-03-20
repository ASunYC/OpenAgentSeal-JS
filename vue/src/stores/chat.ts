import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { Message, ModelConfig, ThinkingStep, ModelProvider } from '../types'
import { useConfigStore } from './config'

export type { Message, ModelConfig, ThinkingStep, ModelProvider }

// API 基础地址 - 使用相对路径，因为前后端在同一域名
const API_BASE = '/api'

export const useChatStore = defineStore('chat', () => {
  // State
  const messages = ref<Message[]>([])
  const isLoading = ref(false)
  const thinkingSteps = ref<ThinkingStep[]>([])
  const isThinking = ref(false)
  const showThinking = ref(true)
  const sessionId = ref(Date.now().toString())
  const currentAssistantMessageId = ref<string | null>(null)

  // Get config store
  const configStore = useConfigStore()

  // Getters
  const currentModel = computed<ModelProvider>(() => configStore.config.defaultModel as ModelProvider)
  const useCoT = computed(() => configStore.config.session.useCoT)
  
  /**
   * 获取当前默认模型配置
   * 通过 defaultModel 获取对应的模型配置
   */
  const currentModelConfig = computed(() => {
    const defaultModelId = configStore.config.defaultModel || 'minimax'
    // 首先尝试通过 model key 查找
    const model = configStore.config.models[defaultModelId]
    if (model) {
      return model
    }
    // 如果找不到，尝试通过 ID 查找
    return configStore.getModelConfigById(defaultModelId)
  })

  /**
   * 获取默认 agent 配置
   * 优先使用 defaultAgent 指定的 agent，否则使用 agents 列表第一个启用的
   */
  function getDefaultAgentConfig() {
    const config = configStore.config
    const defaultAgentId = config.defaultAgent
    
    console.log('[Chat] getDefaultAgentConfig called:')
    console.log('  - defaultAgentId:', defaultAgentId)
    console.log('  - agents count:', config.agents?.length)
    console.log('  - agents:', config.agents?.map(a => ({ id: a.id, name: a.name, systemPrompt: a.systemPrompt?.substring(0, 30) })))
    
    // 首先尝试通过 defaultAgent 获取
    if (defaultAgentId) {
      const agent = config.agents.find(a => a.id === defaultAgentId)
      if (agent) {
        console.log('[Chat] Using defaultAgent:', defaultAgentId)
        console.log('[Chat] Agent systemPrompt:', agent.systemPrompt?.substring(0, 50))
        return agent
      }
      console.log('[Chat] Agent with id', defaultAgentId, 'not found')
    }
    
    // 否则使用第一个启用的 agent
    const enabledAgent = config.agents.find(a => a.enabled !== false)
    if (enabledAgent) {
      console.log('[Chat] Using first enabled agent:', enabledAgent.id)
      console.log('[Chat] Agent systemPrompt:', enabledAgent.systemPrompt?.substring(0, 50))
      return enabledAgent
    }
    
    // 如果没有任何 agent，返回 null
    console.log('[Chat] No agent found, using model config directly')
    return null
  }
  const hasMessages = computed(() => messages.value.length > 0)
  const lastMessage = computed(() => messages.value[messages.value.length - 1])
  const thinking = computed(() => ({
    isThinking: isThinking.value,
    steps: thinkingSteps.value
  }))

  // Send message via server API (流式)
  async function sendMessage(content: string) {
    console.log('[Vue] sendMessage called with:', content.substring(0, 50))
    
    // Check if API key is configured
    if (!configStore.hasApiKey) {
      console.log('[Vue] No API key configured')
      const errorMsg = `请先配置 ${currentModel.value} 的 API Key。请在设置中添加您的 API Key。`
      
      // Add user message
      const userMessage: Message = {
        id: Date.now().toString(),
        role: 'user',
        content,
        timestamp: Date.now()
      }
      messages.value.push(userMessage)

      // Add error message
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: errorMsg,
        timestamp: Date.now()
      }
      messages.value.push(errorMessage)
      return
    }

    // Add user message
    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content,
      timestamp: Date.now()
    }
    messages.value.push(userMessage)
    console.log('[Vue] Added user message')

      // Add assistant message placeholder
      const assistantMessageId = (Date.now() + 1).toString()
      const assistantMessage: Message = {
        id: assistantMessageId,
        role: 'assistant',
        content: '',
        timestamp: Date.now(),
        thinkingSteps: []
      }
      messages.value.push(assistantMessage)
      console.log('[Vue] Added assistant placeholder')

      // Set current assistant message id for associating thinking steps
      currentAssistantMessageId.value = assistantMessageId

      isLoading.value = true
      isThinking.value = true
      thinkingSteps.value = []

    try {
      // 获取默认 agent 配置
      const agentConfig = getDefaultAgentConfig()
      const sessionConfig = configStore.config.session
      
      // 获取模型配置：优先使用 agent 的 modelId，否则使用 defaultModel
      const modelId = agentConfig?.modelId || currentModel.value
      const modelConfig = configStore.getModelConfigById(modelId) || configStore.getModelConfig(currentModel.value)
      
      // 检查模型配置是否存在
      if (!modelConfig) {
        console.error('[Vue] Model config not found for:', modelId)
        console.error('[Vue] Available models:', Object.keys(configStore.config.models))
        throw new Error(`模型配置不存在：${modelId}。请先在设置中配置模型。`)
      }
      
      console.log('\n========== 发送前的配置信息 ==========')
      console.log('[Vue] Agent config:', agentConfig ? { 
        id: agentConfig.id, 
        name: agentConfig.name, 
        systemPrompt: agentConfig.systemPrompt 
      } : 'none')
      console.log('[Vue] Model config:', { id: modelConfig.id, provider: modelConfig.provider, model: modelConfig.model })
      console.log('[Vue] Session config:', { useCoT: sessionConfig.useCoT })
      console.log('[Vue] systemPrompt 将发送给服务端:', agentConfig?.systemPrompt || '(空)')
      console.log('========================================\n')
      
      const url = `${API_BASE}/chat/stream`
      console.log('[Vue] Fetching:', url)
      
      // Call server stream API
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId: sessionId.value,
          message: content,
          provider: modelConfig.provider,
          apiKey: modelConfig.apiKey,
          apiBase: modelConfig.apiBase,
          model: modelConfig.model,
          systemPrompt: agentConfig?.systemPrompt,  // 传递 agent 的 systemPrompt
          useCoT: sessionConfig.useCoT,  // Pass CoT mode flag
        }),
      })

      console.log('[Vue] Response status:', response.status)

      if (!response.ok) {
        const error = await response.json()
        console.error('[Vue] Response error:', error)
        throw new Error(error.error || 'Request failed')
      }

      // 读取 SSE 流
      const reader = response.body?.getReader()
      if (!reader) {
        throw new Error('No response body')
      }

      const decoder = new TextDecoder()
      let buffer = ''
      let chunkCount = 0

      console.log('[Vue] Starting to read stream...')
      
      // eslint-disable-next-line no-constant-condition
      while (true) {
        const { done, value } = await reader.read()
        if (done) {
          console.log('[Vue] Stream done')
          break
        }

        buffer += decoder.decode(value, { stream: true })
        
        // 处理 SSE 数据行
        const lines = buffer.split('\n')
        buffer = lines.pop() || '' // 保留未完成的行

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6))
              chunkCount++
              console.log(`[Vue] Chunk ${chunkCount}:`, data)
              
              if (data.type === 'content') {
                // Update the current assistant message
                const currentMsg = messages.value.find(m => m.id === currentAssistantMessageId.value)
                if (currentMsg && currentMsg.role === 'assistant') {
                  currentMsg.content += data.content
                }
              } else if (data.type === 'thinking') {
                // Add thinking step to both global and current message
                const step: ThinkingStep = {
                  id: Date.now().toString(),
                  type: 'thinking',
                  content: data.content,
                  timestamp: Date.now()
                }
                thinkingSteps.value.push(step)
                // Also add to current assistant message
                const currentMsg = messages.value.find(m => m.id === currentAssistantMessageId.value)
                if (currentMsg && currentMsg.role === 'assistant') {
                  if (!currentMsg.thinkingSteps) currentMsg.thinkingSteps = []
                  currentMsg.thinkingSteps.push(step)
                }
              } else if (data.type === 'tool_call') {
                // Add tool call step to both global and current message
                const step: ThinkingStep = {
                  id: Date.now().toString(),
                  type: 'tool_call',
                  content: data.content,
                  toolName: data.toolCall?.function?.name,
                  timestamp: Date.now()
                }
                thinkingSteps.value.push(step)
                // Also add to current assistant message
                const currentMsg = messages.value.find(m => m.id === currentAssistantMessageId.value)
                if (currentMsg && currentMsg.role === 'assistant') {
                  if (!currentMsg.thinkingSteps) currentMsg.thinkingSteps = []
                  currentMsg.thinkingSteps.push(step)
                }
              } else if (data.type === 'tool_result') {
                // Add tool result step to both global and current message
                const step: ThinkingStep = {
                  id: Date.now().toString(),
                  type: 'tool_result',
                  content: data.content,
                  toolName: data.toolCall?.function?.name,
                  toolOutput: data.content,
                  timestamp: Date.now()
                }
                thinkingSteps.value.push(step)
                // Also add to current assistant message
                const currentMsg = messages.value.find(m => m.id === currentAssistantMessageId.value)
                if (currentMsg && currentMsg.role === 'assistant') {
                  if (!currentMsg.thinkingSteps) currentMsg.thinkingSteps = []
                  currentMsg.thinkingSteps.push(step)
                }
              } else if (data.type === 'done') {
                console.log('[Vue] Received done signal')
                isThinking.value = false
              } else if (data.type === 'error') {
                console.error('[Vue] Received error:', data.error)
                throw new Error(data.error)
              }
            } catch (e) {
              console.error('[Vue] Parse error:', e, 'Line:', line)
            }
          }
        }
      }
      
      console.log(`[Vue] Stream complete, total chunks: ${chunkCount}`)
    } catch (error: unknown) {
      console.error('[Vue] Chat error:', error)
      const lastMsg = messages.value[messages.value.length - 1]
      if (lastMsg && lastMsg.role === 'assistant') {
        const errorMessage = error instanceof Error ? error.message : '请检查 API 配置后重试。'
        lastMsg.content = `抱歉，发生了错误：${errorMessage}`
      }
    } finally {
      isLoading.value = false
      isThinking.value = false
      console.log('[Vue] sendMessage complete')
    }
  }

  // Actions
  function addMessage(message: Message) {
    messages.value.push(message)
  }

  function updateLastMessage(content: string) {
    if (messages.value.length > 0) {
      const lastMsg = messages.value[messages.value.length - 1]
      if (lastMsg.role === 'assistant') {
        lastMsg.content += content
      }
    }
  }

  function setModel(model: ModelProvider) {
    configStore.setDefaultModel(model)
    // Reset session when model changes
    sessionId.value = Date.now().toString()
  }

  function setLoading(loading: boolean) {
    isLoading.value = loading
  }

  function addThinkingStep(step: ThinkingStep) {
    thinkingSteps.value.push(step)
  }

  function clearThinkingSteps() {
    thinkingSteps.value = []
  }

  function setThinking(thinking: boolean) {
    isThinking.value = thinking
    if (!thinking) {
      clearThinkingSteps()
    }
  }

  function clearMessages() {
    messages.value = []
    clearThinkingSteps()
    // Reset session
    sessionId.value = Date.now().toString()
  }

  function toggleThinking() {
    showThinking.value = !showThinking.value
  }

  return {
    messages,
    currentModel,
    isLoading,
    thinkingSteps,
    isThinking,
    showThinking,
    thinking,
    hasMessages,
    lastMessage,
    useCoT,
    sendMessage,
    addMessage,
    updateLastMessage,
    setModel,
    setLoading,
    addThinkingStep,
    clearThinkingSteps,
    setThinking,
    clearMessages,
    toggleThinking
  }
})
