<script setup lang="ts">
import { computed } from 'vue'
import type { ModelProvider } from '../stores/chat'

interface Props {
  currentModel: ModelProvider
}

const props = defineProps<Props>()

const emit = defineEmits<{
  (e: 'change', model: ModelProvider): void
}>()

interface ModelOption {
  value: ModelProvider
  label: string
  description: string
  icon: string
}

const models: ModelOption[] = [
  {
    value: 'minimax',
    label: 'MiniMax-M2.5',
    description: '强大的中文推理能力',
    icon: '🧠'
  },
  {
    value: 'openai',
    label: 'GPT-4',
    description: 'OpenAI 最新模型',
    icon: '🤖'
  },
  {
    value: 'anthropic',
    label: 'Claude-3',
    description: 'Anthropic 智能助手',
    icon: '✨'
  }
]

const currentModelInfo = computed(() =>
  models.find(m => m.value === props.currentModel)
)

const selectModel = (model: ModelProvider) => {
  emit('change', model)
}
</script>

<template>
  <div class="model-selector">
    <div class="current-model">
      <span class="model-icon">{{ currentModelInfo?.icon }}</span>
      <span class="model-label">{{ currentModelInfo?.label }}</span>
      <span class="model-description">{{ currentModelInfo?.description }}</span>
    </div>

    <div class="model-options">
      <button
        v-for="model in models"
        :key="model.value"
        class="model-option"
        :class="{ active: currentModel === model.value }"
        @click="selectModel(model.value)"
      >
        <span class="option-icon">{{ model.icon }}</span>
        <div class="option-info">
          <span class="option-label">{{ model.label }}</span>
          <span class="option-description">{{ model.description }}</span>
        </div>
        <span
          v-if="currentModel === model.value"
          class="check-mark"
        >✓</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.model-selector {
  background: white;
  border-radius: 12px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
  padding: 16px;
  min-width: 280px;
}

.current-model {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: #f8f9fa;
  border-radius: 8px;
  margin-bottom: 16px;
}

.model-icon {
  font-size: 24px;
}

.model-label {
  font-weight: 600;
  font-size: 16px;
  color: #333;
}

.model-description {
  font-size: 12px;
  color: #666;
  margin-left: auto;
}

.model-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.model-option {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border: 2px solid #e0e0e0;
  border-radius: 8px;
  background: white;
  cursor: pointer;
  transition: all 0.2s ease;
  text-align: left;
}

.model-option:hover {
  border-color: #007bff;
  background: #f8f9fa;
}

.model-option.active {
  border-color: #007bff;
  background: #e3f2fd;
}

.option-icon {
  font-size: 20px;
}

.option-info {
  display: flex;
  flex-direction: column;
  flex: 1;
}

.option-label {
  font-weight: 500;
  font-size: 14px;
  color: #333;
}

.option-description {
  font-size: 12px;
  color: #666;
}

.check-mark {
  color: #007bff;
  font-weight: bold;
  font-size: 16px;
}
</style>
