<script setup lang="ts">
import { computed, ref, watch, onMounted } from 'vue'
import type { Message } from '../stores/chat'
import type { ThinkingStep } from '../types'
import ThinkingProcess from './ThinkingProcess.vue'

interface Props {
  message: Message
  isStreaming?: boolean
  thinking?: {
    isThinking: boolean
    steps: ThinkingStep[]
  }
  showThinking?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  thinking: () => ({ isThinking: false, steps: [] }),
  showThinking: true
})

const isUser = computed(() => props.message.role === 'user')
const isAssistant = computed(() => props.message.role === 'assistant')

// 显示内容
const displayContent = ref('')

const formatTime = (timestamp: number) => {
  return new Date(timestamp).toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit'
  })
}

// 监听消息内容变化
watch(() => props.message.content, (newContent, oldContent) => {
  if (props.isStreaming && isAssistant.value) {
    // 流式模式下，直接显示内容（已经有流式效果）
    displayContent.value = newContent
  } else if (newContent && !props.isStreaming && isAssistant.value) {
    // 非流式模式下，使用打字机效果
    const addedText = newContent.slice(oldContent?.length || 0)
    if (addedText) {
      displayContent.value = newContent
    }
  } else {
    displayContent.value = newContent
  }
}, { immediate: true })

// 组件挂载时，如果是已有消息且是助手消息，直接显示
onMounted(() => {
  if (props.message.content) {
    displayContent.value = props.message.content
  }
})
</script>

<template>
  <!-- 思考过程 - 只在 assistant 消息且有思考步骤时显示 -->
  <ThinkingProcess
    v-if="isAssistant && message.thinkingSteps && message.thinkingSteps.length > 0 && showThinking"
    :thinking="{ isThinking: true, steps: message.thinkingSteps }"
    :is-visible="true"
    :max-steps="50"
    class="message-thinking"
  />

  <div
    class="chat-message"
    :class="{
      'user-message': isUser,
      'assistant-message': isAssistant
    }"
  >
    <div class="message-avatar">
      <span v-if="isUser">👤</span>
      <span v-else>🤖</span>
    </div>

    <div class="message-content">
      <div class="message-header">
        <span class="message-role">{{ isUser ? '用户' : 'AI 助手' }}</span>
        <span class="message-time">{{ formatTime(message.timestamp) }}</span>
      </div>

      <div class="message-body">
        <div
          v-if="isStreaming && !message.content"
          class="typing-indicator"
        >
          <span />
          <span />
          <span />
        </div>
        <div
          v-else
          class="message-text"
          v-html="displayContent"
        />
        <span
          v-if="isStreaming && message.content"
          class="cursor"
        >▊</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.chat-message {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
  animation: fadeIn 0.3s ease;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.user-message {
  flex-direction: row-reverse;
}

.user-message .message-content {
  align-items: flex-end;
}

.user-message .message-header {
  flex-direction: row-reverse;
}

.user-message .message-body {
  background: #007bff;
  color: white;
  border-radius: 18px 18px 4px 18px;
}

.assistant-message .message-body {
  background: #f0f0f0;
  color: #333;
  border-radius: 18px 18px 18px 4px;
}

.message-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #e0e0e0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  flex-shrink: 0;
}

.message-content {
  display: flex;
  flex-direction: column;
  max-width: 70%;
}

.message-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
  font-size: 12px;
}

.message-role {
  font-weight: 500;
  color: #666;
}

.user-message .message-role {
  color: #007bff;
}

.message-time {
  color: #999;
}

.message-body {
  padding: 12px 16px;
  line-height: 1.5;
  word-wrap: break-word;
  position: relative;
}

.message-text {
  white-space: pre-wrap;
}

/* 光标闪烁效果 */
.cursor {
  display: inline-block;
  color: #007bff;
  animation: blink 1s infinite;
  margin-left: 2px;
}

@keyframes blink {
  0%, 50% {
    opacity: 1;
  }
  51%, 100% {
    opacity: 0;
  }
}

.typing-indicator {
  display: flex;
  gap: 4px;
  padding: 8px 0;
}

.typing-indicator span {
  width: 8px;
  height: 8px;
  background: #999;
  border-radius: 50%;
  animation: typing 1.4s infinite;
}

.typing-indicator span:nth-child(2) {
  animation-delay: 0.2s;
}

.typing-indicator span:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes typing {
  0%, 60%, 100% {
    transform: translateY(0);
    opacity: 0.4;
  }
  30% {
    transform: translateY(-10px);
    opacity: 1;
  }
}
</style>
