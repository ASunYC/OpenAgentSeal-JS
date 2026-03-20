<template>
  <div class="model-settings">
    <h2 class="section-title">
      模型设置
    </h2>
    
    <!-- 模型卡片列表 -->
    <div class="models-grid">
      <div
        v-for="(modelConfig, modelId) in configStore.config.models"
        :key="modelId"
        class="model-card"
        :class="{ default: modelId === configStore.config.defaultModel }"
      >
        <div class="model-header">
          <h3 class="model-name">
            {{ asString(modelId) }}
          </h3>
          <span
            v-if="modelId === configStore.config.defaultModel"
            class="default-badge"
          >默认</span>
        </div>

        <div class="model-form">
          <div class="form-group">
            <label class="form-label">API Key</label>
            <input
              v-model="modelForms[asString(modelId)].apiKey"
              :type="showApiKeys[asString(modelId)] ? 'text' : 'password'"
              class="form-input"
              placeholder="sk-..."
            >
            <button
              class="toggle-visibility"
              @click="toggleApiKey(asString(modelId))"
            >
              {{ showApiKeys[asString(modelId)] ? '🙈' : '👁️' }}
            </button>
          </div>

          <div class="form-group">
            <label class="form-label">API Base URL</label>
            <input
              v-model="modelForms[asString(modelId)].apiBase"
              type="url"
              class="form-input"
              placeholder="https://api.example.com/v1"
            >
          </div>

          <div class="form-group">
            <label class="form-label">模型名称</label>
            <input
              v-model="modelForms[asString(modelId)].model"
              type="text"
              class="form-input"
              placeholder="gpt-4, claude-3, ..."
            >
          </div>

          <div class="form-group">
            <label class="form-label">供应商</label>
            <input
              v-model="modelForms[asString(modelId)].provider"
              type="text"
              class="form-input"
              placeholder="minimax, openai, anthropic, ..."
            >
          </div>

          <div class="form-group">
            <label class="form-label">协议类型</label>
            <select
              v-model="modelForms[asString(modelId)].protocol"
              class="form-select"
            >
              <option value="openai">
                OpenAI 兼容
              </option>
              <option value="anthropic">
                Anthropic 兼容
              </option>
            </select>
          </div>
        </div>

        <div class="model-actions">
          <button
            class="btn btn-sm btn-primary"
            @click="saveModel(asString(modelId))"
          >
            💾 保存
          </button>
          <button
            v-if="modelId !== configStore.config.defaultModel"
            class="btn btn-sm btn-secondary"
            @click="setDefaultModel(asString(modelId))"
          >
            ⭐ 设为默认
          </button>
          <button
            v-if="modelId !== configStore.config.defaultModel && !isDefaultSystemModel(asString(modelId))"
            class="btn btn-sm btn-danger"
            @click="deleteModel(asString(modelId))"
          >
            🗑️ 删除
          </button>
        </div>
      </div>

      <!-- 添加新模型卡片 -->
      <div
        class="model-card add-card"
        @click="showAddModal = true"
      >
        <div class="add-content">
          <span class="add-icon">➕</span>
          <span class="add-label">添加模型</span>
        </div>
      </div>
    </div>

    <!-- 添加模型弹窗 -->
    <div
      v-if="showAddModal"
      class="modal-overlay"
      @click="showAddModal = false"
    >
      <div
        class="modal"
        @click.stop
      >
        <h3 class="modal-title">
          添加新模型
        </h3>
        
        <div class="modal-form">
          <div class="form-group">
            <label class="form-label">模型 ID</label>
            <input
              v-model="newModel.id"
              type="text"
              class="form-input"
              placeholder="例如：my-gpt4"
            >
          </div>

          <div class="form-group">
            <label class="form-label">API Key</label>
            <input
              v-model="newModel.apiKey"
              type="password"
              class="form-input"
              placeholder="sk-..."
            >
          </div>

          <div class="form-group">
            <label class="form-label">API Base URL</label>
            <input
              v-model="newModel.apiBase"
              type="url"
              class="form-input"
              placeholder="https://api.example.com/v1"
            >
          </div>

          <div class="form-group">
            <label class="form-label">模型名称</label>
            <input
              v-model="newModel.model"
              type="text"
              class="form-input"
              placeholder="gpt-4, claude-3, ..."
            >
          </div>

          <div class="form-group">
            <label class="form-label">供应商</label>
            <input
              v-model="newModel.provider"
              type="text"
              class="form-input"
              placeholder="minimax, openai, anthropic, ..."
            >
          </div>

          <div class="form-group">
            <label class="form-label">协议类型</label>
            <select
              v-model="newModel.protocol"
              class="form-select"
            >
              <option value="openai">
                OpenAI 兼容
              </option>
              <option value="anthropic">
                Anthropic 兼容
              </option>
            </select>
          </div>
        </div>

        <div class="modal-actions">
          <button
            class="btn btn-primary"
            @click="addModel"
          >
            添加
          </button>
          <button
            class="btn btn-secondary"
            @click="showAddModal = false"
          >
            取消
          </button>
        </div>
      </div>
    </div>

    <!-- 消息提示 -->
    <div
      v-if="message"
      :class="['message', message.type]"
    >
      {{ message.text }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue';
import { useConfigStore, type ModelConfig as StoreModelConfig } from '../../stores/config';

const configStore = useConfigStore();

// 系统默认模型 ID 列表（不允许删除）
const DEFAULT_SYSTEM_MODELS = ['minimax', 'kimi', 'glm', 'qwen', 'deepseek', 'doubao'];

// API Key 显示状态
const showApiKeys = reactive<Record<string, boolean>>({});

// 模型表单数据
const modelForms = reactive<Record<string, StoreModelConfig>>({});

// 类型辅助函数：确保 modelId 是 string 类型
const asString = (val: string | number): string => String(val);

// 添加模型弹窗
const showAddModal = ref(false);
const newModel = ref<Partial<StoreModelConfig> & { id: string }>({
  id: '',
  provider: '',
  apiKey: '',
  apiBase: '',
  model: '',
  protocol: 'anthropic',
});

// 消息提示
const message = ref<{ type: 'success' | 'error'; text: string } | null>(null);

// 初始化
onMounted(() => {
  loadModels();
});

// 加载模型配置
const loadModels = () => {
  // 初始化表单
  Object.entries(configStore.config.models).forEach(([modelId, modelConfig]) => {
    modelForms[modelId] = {
      id: modelConfig.id,
      provider: modelConfig.provider || modelId,
      apiKey: modelConfig.apiKey || '',
      apiBase: modelConfig.apiBase || '',
      model: modelConfig.model || '',
      protocol: modelConfig.protocol || 'anthropic',
    };
    showApiKeys[modelId] = false;
  });
};

// 判断是否是系统默认模型
const isDefaultSystemModel = (modelId: string): boolean => {
  return DEFAULT_SYSTEM_MODELS.includes(modelId);
};

// 切换 API Key 显示
const toggleApiKey = (modelId: string) => {
  showApiKeys[modelId] = !showApiKeys[modelId];
};

// 保存模型配置
const saveModel = async (modelId: string) => {
  const model = modelForms[modelId];
  if (!model) return;

  try {
    configStore.updateModelConfig(modelId, {
      id: model.id,
      provider: model.provider || modelId,
      apiKey: model.apiKey,
      apiBase: model.apiBase,
      model: model.model,
      protocol: model.protocol,
    });
    
    message.value = { type: 'success', text: `✅ ${modelId} 已保存` };
    setTimeout(() => { message.value = null; }, 3000);
  } catch (error) {
    message.value = { type: 'error', text: '❌ 保存失败' };
  }
};

// 设为默认模型
const setDefaultModel = async (modelId: string) => {
  try {
    configStore.setDefaultModel(modelId);
    message.value = { type: 'success', text: '✅ 默认模型已更新' };
    setTimeout(() => { message.value = null; }, 3000);
  } catch (error) {
    message.value = { type: 'error', text: '❌ 设置失败' };
  }
};

// 删除模型
const deleteModel = async (modelId: string) => {
  if (!confirm('确定要删除这个模型配置吗？')) return;

  try {
    configStore.deleteModel(modelId);
    // 清理表单状态
    delete modelForms[modelId];
    delete showApiKeys[modelId];
    
    message.value = { type: 'success', text: '✅ 模型已删除' };
    setTimeout(() => { message.value = null; }, 3000);
  } catch (error) {
    message.value = { type: 'error', text: '❌ 删除失败' };
  }
};

// 添加模型
const addModel = async () => {
  if (!newModel.value.id || !newModel.value.apiKey) {
    message.value = { type: 'error', text: '❌ 请填写模型 ID 和 API Key' };
    return;
  }

  if (configStore.config.models[newModel.value.id]) {
    message.value = { type: 'error', text: '❌ 该模型 ID 已存在' };
    return;
  }

  try {
    configStore.addModel(newModel.value.id, {
      id: newModel.value.id,  // 使用用户输入的 ID
      provider: newModel.value.provider || newModel.value.id,
      apiKey: newModel.value.apiKey ?? '',
      apiBase: newModel.value.apiBase ?? '',
      model: newModel.value.model ?? '',
      protocol: (newModel.value.protocol as 'openai' | 'anthropic') ?? 'anthropic',
    });

    // 初始化表单
    modelForms[newModel.value.id] = {
      id: newModel.value.id,
      provider: newModel.value.provider || newModel.value.id,
      apiKey: newModel.value.apiKey,
      apiBase: newModel.value.apiBase,
      model: newModel.value.model || '',
      protocol: newModel.value.protocol || 'anthropic',
    };
    showApiKeys[newModel.value.id] = false;

    showAddModal.value = false;
    newModel.value = {
      id: '',
      provider: '',
      apiKey: '',
      apiBase: '',
      model: '',
      protocol: 'anthropic',
    };
    
    message.value = { type: 'success', text: '✅ 模型已添加' };
    setTimeout(() => { message.value = null; }, 3000);
  } catch (error) {
    message.value = { type: 'error', text: '❌ 添加失败' };
  }
};
</script>

<style scoped>
.model-settings {
  padding: 0;
}

.section-title {
  font-size: 24px;
  font-weight: 600;
  color: #333;
  margin-bottom: 24px;
}

.models-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
  gap: 20px;
  margin-bottom: 20px;
}

.model-card {
  background: #fff;
  border-radius: 12px;
  padding: 20px;
  border: 1px solid #e0e0e0;
  transition: all 0.2s;
  position: relative;
}

.model-card:hover {
  border-color: #1976d2;
  box-shadow: 0 2px 8px rgba(25, 118, 210, 0.1);
}

.model-card.default {
  border-color: #ffd700;
  box-shadow: 0 0 10px rgba(255, 215, 0, 0.3);
}

.model-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.model-name {
  font-size: 18px;
  font-weight: 600;
  color: #333;
  margin: 0;
}

.default-badge {
  background: #ffd700;
  color: #000;
  padding: 4px 10px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 600;
}

.model-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.form-group {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-label {
  font-size: 13px;
  font-weight: 500;
  color: #555;
}

.form-input,
.form-select {
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid #ccc;
  background: #fff;
  color: #333;
  font-size: 14px;
  transition: all 0.2s;
}

.form-input:focus,
.form-select:focus {
  outline: none;
  border-color: #1976d2;
}

.toggle-visibility {
  position: absolute;
  right: 10px;
  top: 32px;
  background: none;
  border: none;
  cursor: pointer;
  font-size: 16px;
  opacity: 0.6;
  transition: opacity 0.2s;
}

.toggle-visibility:hover {
  opacity: 1;
}

.model-actions {
  display: flex;
  gap: 8px;
  margin-top: 16px;
  flex-wrap: wrap;
}

.btn {
  padding: 8px 16px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  border: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.btn-sm {
  padding: 6px 12px;
  font-size: 12px;
}

.btn-primary {
  background: #1976d2;
  color: white;
}

.btn-primary:hover {
  background: #1565c0;
}

.btn-secondary {
  background: #e0e0e0;
  color: #666;
}

.btn-secondary:hover {
  background: #d0d0d0;
  color: #333;
}

.btn-danger {
  background: rgba(244, 67, 54, 0.1);
  color: #c62828;
}

.btn-danger:hover {
  background: #f44336;
  color: white;
}

.add-card {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 200px;
  cursor: pointer;
  border: 2px dashed #ccc;
  background: #fafafa;
}

.add-card:hover {
  border-color: #1976d2;
  background: #e3f2fd;
}

.add-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  color: #666;
}

.add-icon {
  font-size: 32px;
}

.add-label {
  font-size: 14px;
}

/* 弹窗样式 */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal {
  background: #fff;
  border-radius: 16px;
  padding: 24px;
  width: 90%;
  max-width: 450px;
  border: 1px solid #e0e0e0;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
}

.modal-title {
  font-size: 20px;
  font-weight: 600;
  color: #333;
  margin: 0 0 20px 0;
}

.modal-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-bottom: 20px;
}

.modal-actions {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
}

.message {
  padding: 12px 16px;
  border-radius: 8px;
  font-size: 14px;
  text-align: center;
  margin-top: 16px;
}

.message.success {
  background: rgba(76, 175, 80, 0.1);
  color: #2e7d32;
  border: 1px solid #4caf50;
}

.message.error {
  background: rgba(244, 67, 54, 0.1);
  color: #c62828;
  border: 1px solid #f44336;
}
</style>