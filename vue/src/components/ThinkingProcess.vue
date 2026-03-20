<script setup lang="ts">
import { ref, watch, nextTick } from 'vue'
import type { ThinkingStep } from '../types'

interface Props {
  thinking: {
    isThinking: boolean
    steps: ThinkingStep[]
  }
  isVisible: boolean
  maxSteps?: number  // 最大步骤数，默认 100
}

const props = withDefaults(defineProps<Props>(), {
  maxSteps: 100
})

const isExpanded = ref(true)
const contentRef = ref<HTMLDivElement>()

watch(() => props.thinking.steps, async () => {
  await nextTick()
  if (contentRef.value) {
    contentRef.value.scrollTop = contentRef.value.scrollHeight
  }
}, { immediate: true, deep: true })

const toggleExpand = () => {
  isExpanded.value = !isExpanded.value
}

const getStepIcon = (type: ThinkingStep['type']) => {
  switch (type) {
    case 'thinking': return '💭'
    case 'tool_call': return '🔧'
    case 'tool_result': return '✅'
    case 'observation': return '👁️'
    default: return '💭'
  }
}

const getStepTitle = (type: ThinkingStep['type']) => {
  switch (type) {
    case 'thinking': return '思考'
    case 'tool_call': return '调用工具'
    case 'tool_result': return '工具结果'
    case 'observation': return '观察'
    default: return '思考'
  }
}
</script>

<template>
  <div
    v-if="thinking.steps.length > 0"
    class="thinking-process"
  >
    <div
      class="thinking-header"
      @click="toggleExpand"
    >
      <span class="thinking-icon">💭</span>
      <span class="thinking-title">思考过程</span>
      <span class="thinking-progress">
        <span class="thinking-count">{{ thinking.steps.length }} / {{ maxSteps }}</span>
        <span
          v-if="thinking.isThinking"
          class="thinking-status"
        >· 思考中...</span>
      </span>
      <span class="thinking-toggle">{{ isExpanded ? '收起' : '展开' }}</span>
    </div>

    <div
      v-show="isExpanded"
      ref="contentRef"
      class="thinking-content"
    >
      <div
        v-if="thinking.steps.length === 0"
        class="thinking-text"
      >
        正在思考...
      </div>
      <div
        v-else
        class="thinking-steps"
      >
        <div
          v-for="(step, index) in thinking.steps"
          :key="step.id"
          class="thinking-step"
          :class="`step-${step.type}`"
        >
          <div class="step-header">
            <span class="step-number">{{ index + 1 }}</span>
            <span class="step-icon">{{ getStepIcon(step.type) }}</span>
            <span class="step-title">{{ getStepTitle(step.type) }}</span>
            <span
              v-if="step.toolName"
              class="step-tool-name"
            >{{ step.toolName }}</span>
          </div>
          <div class="step-content">
            {{ step.content }}
          </div>
          <div
            v-if="step.toolOutput"
            class="step-output"
          >
            <div class="output-label">
              输出:
            </div>
            <div class="output-content">
              {{ step.toolOutput }}
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.thinking-process {
  background: #f8f9fa;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  margin: 8px 0;
  overflow: hidden;
}

.thinking-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: #e3f2fd;
  cursor: pointer;
  user-select: none;
  transition: background 0.2s ease;
}

.thinking-header:hover {
  background: #bbdefb;
}

.thinking-icon {
  font-size: 14px;
}

.thinking-title {
  font-size: 12px;
  font-weight: 600;
  color: #1976d2;
}

.thinking-progress {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: 8px;
}

.thinking-count {
  font-size: 11px;
  color: #666;
  font-weight: 500;
  background: rgba(0, 0, 0, 0.05);
  padding: 2px 6px;
  border-radius: 4px;
}

.thinking-status {
  font-size: 11px;
  color: #1976d2;
  animation: pulse 1.5s infinite;
}

@keyframes pulse {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.5;
  }
}

.thinking-toggle {
  font-size: 11px;
  color: #666;
  margin-left: auto;
}

.thinking-content {
  max-height: 300px;
  overflow-y: auto;
  padding: 12px;
  animation: slideDown 0.3s ease;
}

@keyframes slideDown {
  from {
    max-height: 0;
    opacity: 0;
  }
  to {
    max-height: 300px;
    opacity: 1;
  }
}

.thinking-text {
  font-size: 13px;
  line-height: 1.6;
  color: #555;
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
  white-space: pre-wrap;
  word-wrap: break-word;
}

/* 思考步骤列表 */
.thinking-steps {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.thinking-step {
  background: white;
  border-radius: 6px;
  padding: 10px 12px;
  border-left: 3px solid #1976d2;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.thinking-step:hover {
  transform: translateX(2px);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.thinking-step.step-tool_call {
  border-left-color: #ff9800;
}

.thinking-step.step-tool_result {
  border-left-color: #4caf50;
}

.thinking-step.step-observation {
  border-left-color: #9c27b0;
}

.step-header {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 6px;
}

.step-number {
  font-size: 10px;
  font-weight: 700;
  color: #fff;
  background: #1976d2;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.thinking-step.step-tool_call .step-number {
  background: #ff9800;
}

.thinking-step.step-tool_result .step-number {
  background: #4caf50;
}

.thinking-step.step-observation .step-number {
  background: #9c27b0;
}

.step-icon {
  font-size: 12px;
}

.step-title {
  font-size: 11px;
  font-weight: 600;
  color: #666;
  text-transform: uppercase;
}

.step-tool-name {
  font-size: 11px;
  color: #1976d2;
  background: #e3f2fd;
  padding: 2px 6px;
  border-radius: 4px;
  margin-left: auto;
}

.step-content {
  font-size: 13px;
  line-height: 1.5;
  color: #333;
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
  white-space: pre-wrap;
  word-wrap: break-word;
  margin-left: 24px;
}

.step-output {
  margin-top: 8px;
  padding: 8px;
  background: #f5f5f5;
  border-radius: 4px;
  margin-left: 24px;
}

.output-label {
  font-size: 11px;
  color: #666;
  margin-bottom: 4px;
}

.output-content {
  font-size: 12px;
  line-height: 1.4;
  color: #555;
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
  white-space: pre-wrap;
  word-wrap: break-word;
}

/* 滚动条样式 */
.thinking-content::-webkit-scrollbar {
  width: 6px;
}

.thinking-content::-webkit-scrollbar-track {
  background: #f1f1f1;
  border-radius: 3px;
}

.thinking-content::-webkit-scrollbar-thumb {
  background: #c1c1c1;
  border-radius: 3px;
}

.thinking-content::-webkit-scrollbar-thumb:hover {
  background: #a1a1a1;
}
</style>