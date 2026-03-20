<script setup lang="ts">
import { ref, computed, nextTick, watch } from 'vue'
import { useChatStore, type ModelProvider } from '../stores/chat'
import { useConfigStore } from '../stores/config'
import ChatMessage from '../components/ChatMessage.vue'
import ModelSelector from '../components/ModelSelector.vue'
import ThinkingProcess from '../components/ThinkingProcess.vue'
import NewSettingsPanel from '../components/settings/SettingsPanel.vue'

// Props
const props = defineProps<{
  isExpanded: boolean
}>()

// Emits
const emit = defineEmits<{
  toggleExpand: []
  close: []
}>()

const chatStore = useChatStore()
const configStore = useConfigStore()
const inputMessage = ref('')
const messagesContainer = ref<HTMLDivElement>()
const showModelSelector = ref(false)
const showSettings = ref(false)

const messages = computed(() => chatStore.messages)
const isLoading = computed(() => chatStore.isLoading)
const currentModel = computed(() => chatStore.currentModel)
const thinking = computed(() => chatStore.thinking)
const showThinking = computed(() => chatStore.showThinking)

// 自动滚动到底部
watch(messages, async () => {
  await nextTick()
  scrollToBottom()
}, { deep: true })

const scrollToBottom = () => {
  if (messagesContainer.value) {
    messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight
  }
}

const handleSend = async () => {
  const content = inputMessage.value.trim()
  if (!content || isLoading.value) return

  inputMessage.value = ''
  await chatStore.sendMessage(content)
}

const handleKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    handleSend()
  }
}

const handleModelChange = (model: ModelProvider) => {
  chatStore.setModel(model)
  showModelSelector.value = false
}


const clearChat = () => {
  if (confirm('确定要清空所有对话吗？')) {
    chatStore.clearMessages()
  }
}

const toggleExpand = () => {
  emit('toggleExpand')
}

const closeChat = () => {
  emit('close')
}
</script>

<template>
  <div
    class="chat-view"
    :class="{ expanded: props.isExpanded }"
  >
    <!-- 头部 -->
    <header class="chat-header">
      <div class="header-left">
        <h1 class="app-title">
          🦭 Open Agent Seal
        </h1>
        <span class="app-subtitle">智能助手</span>
      </div>

      <div class="header-right">
        <div
          class="model-display"
          @click="showModelSelector = !showModelSelector"
        >
          <span class="model-icon">
            {{ currentModel === 'minimax' ? '🧠' : currentModel === 'openai' ? '🤖' : '✨' }}
          </span>
          <span class="model-name">
            {{ currentModel === 'minimax' ? 'MiniMax-M2.5' : currentModel === 'openai' ? 'GPT-4' : 'Claude-3' }}
          </span>
          <span class="dropdown-arrow">▼</span>
        </div>

        <button
          class="settings-btn"
          title="设置"
          @click="showSettings = true"
        >
          ⚙️
        </button>

        <button
          class="clear-btn"
          title="清空对话"
          @click="clearChat"
        >
          🗑️
        </button>

        <!-- 放大/缩小按钮 -->
        <button
          class="expand-btn"
          :title="isExpanded ? '缩小' : '放大'"
          @click="toggleExpand"
        >
          <span v-if="isExpanded">⬇️</span>
          <span v-else>⬆️</span>
        </button>

        <!-- 关闭按钮 -->
        <button
          class="close-btn"
          title="关闭"
          @click="closeChat"
        >
          ✕
        </button>
      </div>
    </header>

    <!-- 模型选择器下拉框 -->
    <div
      v-if="showModelSelector"
      class="model-selector-dropdown"
    >
      <ModelSelector
        :current-model="currentModel"
        @change="handleModelChange"
      />
    </div>

    <!-- 设置面板 -->
    <NewSettingsPanel
      :is-visible="showSettings"
      @close="showSettings = false"
    />

    <!-- 消息列表 -->
    <div
      ref="messagesContainer"
      class="messages-container"
    >
      <div
        v-if="messages.length === 0"
        class="empty-state"
      >
        <div class="empty-icon">
          🦭
        </div>
        <h2>欢迎使用 Open Agent Seal</h2>
        <p>我可以帮您解答问题、编写代码、分析数据等</p>
        <div class="quick-actions">
          <button @click="inputMessage = '帮我写一个快速排序算法'">
            💡 写算法
          </button>
          <button @click="inputMessage = '解释一下什么是机器学习'">
            🧠 解释概念
          </button>
          <button @click="inputMessage = '帮我优化这段代码'">
            ⚡ 优化代码
          </button>
        </div>
      </div>

      <template v-else>
        <ChatMessage
          v-for="(message, index) in messages"
          :key="message.id"
          :message="message"
          :is-streaming="isLoading && message.role === 'assistant' && index === messages.length - 1"
          :thinking="thinking"
          :show-thinking="showThinking"
        />
      </template>
    </div>

    <!-- 输入区域 -->
    <div class="input-area">
      <div class="input-container">
        <!-- CoT 模式切换按钮 -->
        <button
          class="cot-toggle-btn"
          :class="{ active: configStore.config.session.useCoT }"
          title="思考模式 (CoT)"
          @click="configStore.toggleCoT"
        >
          <span class="cot-icon">🧠</span>
        </button>
        <textarea
          v-model="inputMessage"
          class="message-input"
          placeholder="输入消息... (Enter 发送，Shift+Enter 换行)"
          rows="1"
          @keydown="handleKeydown"
          @input="(e) => {
            const target = e.target as HTMLTextAreaElement
            target.style.height = 'auto'
            target.style.height = target.scrollHeight + 'px'
          }"
        />
        <button
          class="send-btn"
          :disabled="!inputMessage.trim() || isLoading"
          @click="handleSend"
        >
          <span
            v-if="isLoading"
            class="loading-spinner"
          />
          <span v-else>➤</span>
        </button>
      </div>
      <div class="input-hints">
        <span>Enter 发送 · Shift+Enter 换行</span>
        <span
          :class="{ 'cot-active': configStore.config.session.useCoT }"
          class="cot-status"
        >
          {{ configStore.config.session.useCoT ? '🧠 思考模式已开启' : '🧠 思考模式已关闭' }}
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.chat-view {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #f5f5f5;
}

.chat-view.expanded {
  width: 100%;
}

/* 头部样式 */
.chat-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: white;
  border-bottom: 1px solid #e0e0e0;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
  flex-shrink: 0;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.app-title {
  font-size: 16px;
  font-weight: 700;
  color: #333;
  margin: 0;
}

.app-subtitle {
  font-size: 12px;
  color: #666;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.model-display {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  background: #f8f9fa;
  border-radius: 16px;
  cursor: pointer;
  transition: background 0.2s ease;
  font-size: 12px;
}

.model-display:hover {
  background: #e9ecef;
}

.model-icon {
  font-size: 14px;
}

.model-name {
  font-weight: 500;
  color: #333;
}

.dropdown-arrow {
  font-size: 8px;
  color: #666;
}

.clear-btn,
.settings-btn,
.expand-btn,
.close-btn {
  padding: 6px;
  background: none;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
  transition: background 0.2s ease;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
}

.clear-btn:hover,
.settings-btn:hover {
  background: #f0f0f0;
}

.expand-btn {
  background: #e3f2fd;
  color: #1976d2;
}

.expand-btn:hover {
  background: #bbdefb;
}

.close-btn {
  background: #ffebee;
  color: #c62828;
  font-weight: bold;
}

.close-btn:hover {
  background: #ffcdd2;
}

/* 模型选择器下拉框 */
.model-selector-dropdown {
  position: absolute;
  top: 60px;
  right: 16px;
  z-index: 100;
}

/* 消息容器 */
.messages-container {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
  scroll-behavior: smooth;
}

/* 空状态 */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  text-align: center;
  color: #666;
}

.empty-icon {
  font-size: 48px;
  margin-bottom: 16px;
}

.empty-state h2 {
  font-size: 18px;
  font-weight: 600;
  color: #333;
  margin: 0 0 8px 0;
}

.empty-state p {
  font-size: 14px;
  margin: 0 0 16px 0;
}

.quick-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: center;
}

.quick-actions button {
  padding: 8px 16px;
  background: white;
  border: 1px solid #e0e0e0;
  border-radius: 16px;
  cursor: pointer;
  font-size: 12px;
  transition: all 0.2s ease;
}

.quick-actions button:hover {
  background: #f8f9fa;
  border-color: #007bff;
  color: #007bff;
}

/* 输入区域 */
.input-area {
  padding: 12px 16px;
  background: white;
  border-top: 1px solid #e0e0e0;
  flex-shrink: 0;
}

.input-container {
  display: flex;
  gap: 8px;
  align-items: flex-end;
}

.message-input {
  flex: 1;
  padding: 10px 14px;
  border: 1px solid #e0e0e0;
  border-radius: 16px;
  font-size: 13px;
  line-height: 1.4;
  resize: none;
  max-height: 100px;
  font-family: inherit;
  transition: border-color 0.2s ease;
}

.message-input:focus {
  outline: none;
  border-color: #007bff;
}

.send-btn {
  width: 36px;
  height: 36px;
  padding: 0;
  background: #007bff;
  border: none;
  border-radius: 50%;
  color: white;
  font-size: 14px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
  flex-shrink: 0;
}

.send-btn:hover:not(:disabled) {
  background: #0056b3;
}

.send-btn:disabled {
  background: #ccc;
  cursor: not-allowed;
}

.loading-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid transparent;
  border-top-color: white;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.input-hints {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 6px;
  font-size: 11px;
  color: #999;
}

.cot-status {
  transition: color 0.2s ease;
}

.cot-status.cot-active {
  color: #007bff;
  font-weight: 500;
}

/* CoT 切换按钮样式 */
.cot-toggle-btn {
  width: 36px;
  height: 36px;
  padding: 0;
  background: #f0f0f0;
  border: 1px solid #e0e0e0;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
  flex-shrink: 0;
}

.cot-toggle-btn:hover {
  background: #e0e0e0;
}

.cot-toggle-btn.active {
  background: #007bff;
  border-color: #007bff;
  animation: pulse 2s infinite;
}

.cot-toggle-btn.active .cot-icon {
  filter: brightness(0) invert(1);
}

@keyframes pulse {
  0%, 100% {
    box-shadow: 0 0 0 0 rgba(0, 123, 255, 0.4);
  }
  50% {
    box-shadow: 0 0 0 8px rgba(0, 123, 255, 0);
  }
}

.cot-icon {
  font-size: 16px;
}

/* 滚动条样式 */
.messages-container::-webkit-scrollbar {
  width: 6px;
}

.messages-container::-webkit-scrollbar-track {
  background: transparent;
}

.messages-container::-webkit-scrollbar-thumb {
  background: #c1c1c1;
  border-radius: 3px;
}

.messages-container::-webkit-scrollbar-thumb:hover {
  background: #a1a1a1;
}
</style>
