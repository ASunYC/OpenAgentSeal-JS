<template>
  <div class="settings-panel">
    <div class="settings-header">
      <h2>设置</h2>
      <button
        class="close-btn"
        @click="close"
      >
        ×
      </button>
    </div>

    <div class="settings-content">
      <!-- User Info Section -->
      <section class="settings-section">
        <h3>用户信息</h3>
        <div class="form-group">
          <label>用户名</label>
          <input
            v-model="userForm.name"
            type="text"
            placeholder="请输入用户名"
            @change="updateUser"
          >
        </div>
        <div class="form-group">
          <label>邮箱</label>
          <input
            v-model="userForm.email"
            type="email"
            placeholder="请输入邮箱"
            @change="updateUser"
          >
        </div>
      </section>

      <!-- Models Configuration Section -->
      <section class="settings-section">
        <h3>大模型配置</h3>
        
        <!-- Model Tabs -->
        <div class="model-tabs">
          <button
            v-for="(modelConfig, modelId) in configStore.config.models"
            :key="modelId"
            :class="['tab-btn', { active: currentModelTab === modelId }]"
            @click="currentModelTab = asString(modelId)"
          >
            {{ modelId }}
            <span
              v-if="hasModelApiKey(asString(modelId))"
              class="indicator"
            >✓</span>
          </button>
          <button
            class="tab-btn add-btn"
            @click="showAddModelDialog = true"
          >
            + 添加
          </button>
        </div>

        <!-- Model Config Form -->
        <div
          v-for="(modelConfig, modelId) in configStore.config.models"
          v-show="currentModelTab === modelId"
          :key="modelId"
          class="model-config"
        >
          <div class="form-group">
            <label>模型 ID</label>
            <input
              :value="modelId"
              type="text"
              disabled
              class="disabled-input"
            >
          </div>

          <div class="form-group">
            <label>Provider ID</label>
            <input
              v-model="modelForms[asString(modelId)].provider"
              type="text"
              placeholder="请输入 Provider ID（如：minimax）"
            >
            <p class="hint">
              用于标识模型提供商，默认为模型 ID
            </p>
          </div>

          <div class="form-group">
            <label>API Key</label>
            <div class="api-key-input">
              <input
                v-model="modelForms[asString(modelId)].apiKey"
                :type="showApiKey[asString(modelId)] ? 'text' : 'password'"
                placeholder="请输入 API Key"
              >
              <button
                class="toggle-btn"
                @click="toggleShowApiKey(asString(modelId))"
              >
                {{ showApiKey[asString(modelId)] ? '隐藏' : '显示' }}
              </button>
            </div>
            <p class="hint">
              您的 API Key 将保存在本地浏览器中
            </p>
          </div>

          <div class="form-group">
            <label>API Base URL</label>
            <input
              v-model="modelForms[asString(modelId)].apiBase"
              type="text"
              placeholder="请输入 API Base URL"
            >
          </div>

          <div class="form-group">
            <label>模型名称</label>
            <input
              v-model="modelForms[asString(modelId)].model"
              type="text"
              placeholder="请输入模型名称"
            >
          </div>

          <div class="form-group">
            <label>协议类型</label>
            <select v-model="modelForms[asString(modelId)].protocol">
              <option
                v-for="opt in protocolOptions"
                :key="opt.value"
                :value="opt.value"
              >
                {{ opt.label }}
              </option>
            </select>
            <p class="hint">
              选择 API 协议类型，默认为 Anthropic
            </p>
          </div>

          <div class="form-actions">
            <button
              class="delete-btn"
              :disabled="isDefaultModel(asString(modelId))"
              @click="deleteModel(asString(modelId))"
            >
              删除模型
            </button>
            <button
              class="save-btn"
              @click="saveModelConfig(asString(modelId))"
            >
              保存 {{ modelId }} 配置
            </button>
          </div>
        </div>
      </section>

      <!-- Agents Section -->
      <section class="settings-section">
        <h3>智能体配置</h3>
        
        <!-- Agent List -->
        <div class="agent-list">
          <div
            v-for="(agent, index) in configStore.config.agents"
            :key="agent.id"
            :class="['agent-item', { active: currentAgentIndex === index }]"
            @click="currentAgentIndex = index"
          >
            <div class="agent-info">
              <span class="agent-name">{{ agent.name }}</span>
              <span class="agent-model">使用模型：{{ agent.modelId }}</span>
            </div>
            <div class="agent-actions">
              <select
                v-model="configStore.config.agents[index].modelId"
                @change="updateAgentModelId(index)"
                @click.stop
              >
                <option
                  v-for="(modelConfig, modelId) in configStore.config.models"
                  :key="modelId"
                  :value="modelId"
                >
                  {{ modelId }}
                </option>
              </select>
              <button
                class="remove-agent-btn"
                title="移除智能体"
                @click.stop="removeAgent(index)"
              >
                🗑️
              </button>
            </div>
          </div>
        </div>

        <button
          class="add-agent-btn"
          @click="showAddAgentDialog = true"
        >
          + 添加智能体
        </button>
      </section>

      <!-- Default Model Section -->
      <section class="settings-section">
        <h3>默认设置</h3>
        <div class="form-group">
          <label>选择默认使用的大模型</label>
          <select
            v-model="defaultModel"
            @change="updateDefaultModel"
          >
            <option
              v-for="(modelConfig, modelId) in configStore.config.models"
              :key="modelId"
              :value="modelId"
            >
              {{ modelId }}
            </option>
          </select>
        </div>
      </section>

      <!-- Actions Section -->
      <section class="settings-section actions">
        <button
          class="reset-btn"
          @click="resetConfig"
        >
          重置所有配置
        </button>
      </section>
    </div>

    <!-- Add Model Dialog -->
    <div
      v-if="showAddModelDialog"
      class="dialog-overlay"
      @click="showAddModelDialog = false"
    >
      <div
        class="dialog"
        @click.stop
      >
        <h3>添加新模型</h3>
        <div class="form-group">
          <label>模型 ID</label>
          <input
            v-model="newModelId"
            type="text"
            placeholder="请输入模型 ID（如：my-model）"
          >
        </div>
        <div class="form-group">
          <label>Provider ID</label>
          <input
            v-model="newModelConfig.provider"
            type="text"
            placeholder="请输入 Provider ID（如：minimax）"
          >
        </div>
        <div class="form-group">
          <label>API Key</label>
          <input
            v-model="newModelConfig.apiKey"
            type="password"
            placeholder="请输入 API Key"
          >
        </div>
        <div class="form-group">
          <label>API Base URL</label>
          <input
            v-model="newModelConfig.apiBase"
            type="text"
            placeholder="请输入 API Base URL"
          >
        </div>
        <div class="form-group">
          <label>模型名称</label>
          <input
            v-model="newModelConfig.model"
            type="text"
            placeholder="请输入模型名称"
          >
        </div>
        <div class="form-group">
          <label>协议类型</label>
          <select v-model="newModelConfig.protocol">
            <option
              v-for="opt in protocolOptions"
              :key="opt.value"
              :value="opt.value"
            >
              {{ opt.label }}
            </option>
          </select>
        </div>
        <div class="dialog-actions">
          <button
            class="cancel-btn"
            @click="showAddModelDialog = false"
          >
            取消
          </button>
          <button
            class="confirm-btn"
            @click="addModel"
          >
            添加
          </button>
        </div>
      </div>
    </div>

    <!-- Add Agent Dialog -->
    <div
      v-if="showAddAgentDialog"
      class="dialog-overlay"
      @click="showAddAgentDialog = false"
    >
      <div
        class="dialog"
        @click.stop
      >
        <h3>添加新智能体</h3>
        <div class="form-group">
          <label>智能体名称</label>
          <input
            v-model="newAgent.name"
            type="text"
            placeholder="请输入智能体名称"
          >
        </div>
        <div class="form-group">
          <label>描述</label>
          <input
            v-model="newAgent.description"
            type="text"
            placeholder="请输入描述"
          >
        </div>
        <div class="form-group">
          <label>选择使用的模型</label>
          <select v-model="newAgent.modelId">
            <option
              v-for="(modelConfig, modelId) in configStore.config.models"
              :key="modelId"
              :value="modelId"
            >
              {{ modelId }}
            </option>
          </select>
        </div>
        <div class="form-group">
          <label>系统提示词</label>
          <textarea
            v-model="newAgent.systemPrompt"
            rows="3"
            placeholder="请输入系统提示词"
            class="form-textarea"
          />
        </div>
        <div class="dialog-actions">
          <button
            class="cancel-btn"
            @click="showAddAgentDialog = false"
          >
            取消
          </button>
          <button
            class="confirm-btn"
            @click="addAgent"
          >
            添加
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { useConfigStore, type ProtocolType, type AgentConfig } from '../stores/config'

defineProps<{
  show: boolean
}>()

const emit = defineEmits<{
  close: []
}>()

const configStore = useConfigStore()

// Dialogs
const showAddModelDialog = ref(false)
const showAddAgentDialog = ref(false)

// Tabs
const currentModelTab = ref<string>('minimax')
const currentAgentIndex = ref<number>(0)

// User form
const userForm = reactive({
  name: '',
  email: ''
})

// Model forms
const modelForms = reactive<Record<string, { 
  id: string
  provider: string
  apiKey: string
  apiBase: string
  model: string
  protocol: ProtocolType
}>>({})

// Protocol options
const protocolOptions = [
  { value: 'openai', label: 'OpenAI' },
  { value: 'anthropic', label: 'Anthropic' }
]

// Show API key toggle
const showApiKey = reactive<Record<string, boolean>>({})

// Default model
const defaultModel = ref<string>('minimax')

// New model
const newModelId = ref('')
const newModelConfig = reactive<{
  provider: string
  apiKey: string
  apiBase: string
  model: string
  protocol: ProtocolType
}>({
  provider: '',
  apiKey: '',
  apiBase: '',
  model: '',
  protocol: 'anthropic'
})

// New agent
const newAgent = reactive<Omit<AgentConfig, 'id' | 'createdAt'>>({
  name: '',
  description: '',
  modelId: 'minimax',
  systemPrompt: '',
  avatar: '',
  enabled: true
})

// Initialize forms from store
onMounted(() => {
  // Load user info
  userForm.name = configStore.config.user.name
  userForm.email = configStore.config.user.email

  // Initialize model forms
  Object.entries(configStore.config.models).forEach(([modelId, modelConfig]) => {
    modelForms[modelId] = {
      id: modelConfig.id,
      provider: modelConfig.provider || modelId,
      apiKey: modelConfig.apiKey,
      apiBase: modelConfig.apiBase,
      model: modelConfig.model,
      protocol: modelConfig.protocol
    }
    showApiKey[modelId] = false
  })

  // Load default model
  defaultModel.value = configStore.config.defaultModel || 'minimax'
  currentModelTab.value = configStore.config.defaultModel || 'minimax'
})

// 类型辅助函数：确保 modelId 是 string 类型
const asString = (val: string | number): string => String(val)

// Methods
function close() {
  emit('close')
}

function updateUser() {
  configStore.updateUser({
    name: userForm.name,
    email: userForm.email
  })
}

function toggleShowApiKey(modelId: string) {
  showApiKey[modelId] = !showApiKey[modelId]
}

function hasModelApiKey(modelId: string): boolean {
  const model = configStore.config.models[modelId]
  return !!model?.apiKey
}

function saveModelConfig(modelId: string) {
  const form = modelForms[modelId]
  configStore.updateModelConfig(modelId, {
    id: form.id,
    provider: form.provider,
    apiKey: form.apiKey,
    apiBase: form.apiBase,
    model: form.model,
    protocol: form.protocol
  })
  alert('配置已保存！')
}

function deleteModel(modelId: string) {
  if (isDefaultModel(modelId)) {
    alert('无法删除默认模型，请先更改默认模型设置')
    return
  }
  if (confirm(`确定要删除模型 "${modelId}" 吗？`)) {
    configStore.deleteModel(modelId)
    // Update current tab if deleted
    if (currentModelTab.value === modelId) {
      const remainingModels = Object.keys(configStore.config.models)
      currentModelTab.value = remainingModels[0] || ''
    }
  }
}

function isDefaultModel(modelId: string): boolean {
  return configStore.config.defaultModel === modelId
}

function updateDefaultModel() {
  configStore.setDefaultModel(defaultModel.value)
}

function updateAgentModelId(index: number) {
  const agent = configStore.config.agents[index]
  if (agent) {
    configStore.updateAgentModelId(agent.id, agent.modelId)
  }
}

function removeAgent(index: number) {
  if (confirm('确定要移除该智能体吗？')) {
    configStore.removeAgent(index)
    if (currentAgentIndex.value >= configStore.config.agents.length) {
      currentAgentIndex.value = Math.max(0, configStore.config.agents.length - 1)
    }
  }
}

function addModel() {
  if (!newModelId.value) {
    alert('请输入模型 ID')
    return
  }
  if (!newModelConfig.apiKey) {
    alert('请输入 API Key')
    return
  }
  
  configStore.addModel(newModelId.value, {
    id: newModelId.value,  // 使用用户输入的 ID
    provider: newModelConfig.provider || newModelId.value,  // 使用输入的 provider 或模型 ID
    apiKey: newModelConfig.apiKey,
    apiBase: newModelConfig.apiBase,
    model: newModelConfig.model,
    protocol: newModelConfig.protocol
  })
  
  // Reset form
  newModelId.value = ''
  newModelConfig.provider = ''
  newModelConfig.apiKey = ''
  newModelConfig.apiBase = ''
  newModelConfig.model = ''
  newModelConfig.protocol = 'anthropic'
  showAddModelDialog.value = false
}

function addAgent() {
  if (!newAgent.name) {
    alert('请输入智能体名称')
    return
  }
  
  configStore.addAgent({
    name: newAgent.name,
    description: newAgent.description,
    modelId: newAgent.modelId,
    systemPrompt: newAgent.systemPrompt,
    avatar: newAgent.avatar,
    enabled: newAgent.enabled
  })
  
  // Reset form
  newAgent.name = ''
  newAgent.description = ''
  newAgent.modelId = 'minimax'
  newAgent.systemPrompt = ''
  newAgent.avatar = ''
  showAddAgentDialog.value = false
}

function resetConfig() {
  if (confirm('确定要重置所有配置吗？此操作不可恢复。')) {
    configStore.resetConfig()
    // Reload forms
    userForm.name = ''
    userForm.email = ''
    
    // Clear and reinitialize model forms
    Object.keys(modelForms).forEach(key => delete modelForms[key])
    Object.keys(showApiKey).forEach(key => delete showApiKey[key])
    
    Object.entries(configStore.config.models).forEach(([modelId, modelConfig]) => {
      modelForms[modelId] = {
        id: modelConfig.id,
        provider: modelConfig.provider || modelId,
        apiKey: modelConfig.apiKey,
        apiBase: modelConfig.apiBase,
        model: modelConfig.model,
        protocol: modelConfig.protocol
      }
      showApiKey[modelId] = false
    })
    
    defaultModel.value = configStore.config.defaultModel || 'minimax'
    currentModelTab.value = configStore.config.defaultModel || 'minimax'
    currentAgentIndex.value = 0
  }
}
</script>

<style scoped>
.settings-panel {
  position: fixed;
  top: 0;
  right: 0;
  width: 400px;
  height: 100vh;
  background: #fff;
  box-shadow: -2px 0 8px rgba(0, 0, 0, 0.1);
  z-index: 1000;
  display: flex;
  flex-direction: column;
}

.settings-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid #e0e0e0;
}

.settings-header h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
}

.close-btn {
  background: none;
  border: none;
  font-size: 24px;
  cursor: pointer;
  color: #666;
  padding: 0;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  transition: background 0.2s;
}

.close-btn:hover {
  background: #f0f0f0;
}

.settings-content {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
}

.settings-section {
  margin-bottom: 24px;
}

.settings-section h3 {
  margin: 0 0 16px 0;
  font-size: 14px;
  font-weight: 600;
  color: #333;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.form-group {
  margin-bottom: 16px;
}

.form-group label {
  display: block;
  margin-bottom: 6px;
  font-size: 13px;
  font-weight: 500;
  color: #555;
}

.form-group input,
.form-group select,
.form-group textarea {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid #d0d0d0;
  border-radius: 6px;
  font-size: 14px;
  transition: border-color 0.2s;
  box-sizing: border-box;
}

.form-group input:focus,
.form-group select:focus,
.form-group textarea:focus {
  outline: none;
  border-color: #4a90d9;
}

.form-group textarea {
  resize: vertical;
  font-family: inherit;
}

.disabled-input {
  background: #f5f5f5;
  color: #888;
  cursor: not-allowed;
}

.api-key-input {
  display: flex;
  gap: 8px;
}

.api-key-input input {
  flex: 1;
}

.toggle-btn {
  padding: 10px 16px;
  background: #f0f0f0;
  border: 1px solid #d0d0d0;
  border-radius: 6px;
  cursor: pointer;
  font-size: 13px;
  white-space: nowrap;
}

.toggle-btn:hover {
  background: #e0e0e0;
}

.hint {
  margin: 6px 0 0 0;
  font-size: 12px;
  color: #888;
}

.model-tabs {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.tab-btn {
  flex: 1;
  min-width: 80px;
  padding: 10px;
  background: #f5f5f5;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 500;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.tab-btn:hover {
  background: #e8e8e8;
}

.tab-btn.active {
  background: #4a90d9;
  color: white;
  border-color: #4a90d9;
}

.tab-btn.add-btn {
  background: #e8f5e9;
  border-color: #81c784;
  color: #2e7d32;
}

.tab-btn.add-btn:hover {
  background: #c8e6c9;
}

.indicator {
  font-size: 12px;
  color: #4caf50;
}

.tab-btn.active .indicator {
  color: #90ee90;
}

.model-config {
  background: #f9f9f9;
  padding: 16px;
  border-radius: 8px;
}

.form-actions {
  display: flex;
  gap: 12px;
  margin-top: 16px;
}

.save-btn {
  flex: 1;
  padding: 12px;
  background: #4a90d9;
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  transition: background 0.2s;
}

.save-btn:hover {
  background: #3a7bc8;
}

.delete-btn {
  padding: 12px 16px;
  background: #ff5252;
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  transition: background 0.2s;
}

.delete-btn:hover {
  background: #e04848;
}

.delete-btn:disabled {
  background: #ccc;
  cursor: not-allowed;
}

.agent-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 16px;
}

.agent-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px;
  background: #f5f5f5;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.agent-item:hover {
  background: #e8e8e8;
}

.agent-item.active {
  background: #e3f2fd;
  border-color: #4a90d9;
}

.agent-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.agent-name {
  font-weight: 500;
  font-size: 14px;
}

.agent-model {
  font-size: 12px;
  color: #666;
}

.agent-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.agent-actions select {
  padding: 6px 10px;
  font-size: 12px;
  border: 1px solid #d0d0d0;
  border-radius: 4px;
  background: white;
}

.remove-agent-btn {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 16px;
  padding: 4px;
  border-radius: 4px;
  transition: background 0.2s;
}

.remove-agent-btn:hover {
  background: #ffebee;
}

.add-agent-btn {
  width: 100%;
  padding: 12px;
  background: #f5f5f5;
  border: 1px dashed #ccc;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
  color: #666;
  transition: all 0.2s;
}

.add-agent-btn:hover {
  background: #e8e8e8;
  border-color: #999;
  color: #333;
}

.actions {
  border-top: 1px solid #e0e0e0;
  padding-top: 20px;
}

.reset-btn {
  width: 100%;
  padding: 12px;
  background: #ff5252;
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  transition: background 0.2s;
}

.reset-btn:hover {
  background: #e04848;
}

/* Dialog styles */
.dialog-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
}

.dialog {
  background: white;
  border-radius: 8px;
  padding: 24px;
  width: 400px;
  max-width: 90vw;
  max-height: 90vh;
  overflow-y: auto;
}

.dialog h3 {
  margin: 0 0 20px 0;
  font-size: 18px;
  font-weight: 600;
}

.dialog-actions {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
  margin-top: 20px;
}

.cancel-btn {
  padding: 10px 20px;
  background: #f0f0f0;
  border: 1px solid #d0d0d0;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
}

.cancel-btn:hover {
  background: #e0e0e0;
}

.confirm-btn {
  padding: 10px 20px;
  background: #4a90d9;
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
}

.confirm-btn:hover {
  background: #3a7bc8;
}
</style>