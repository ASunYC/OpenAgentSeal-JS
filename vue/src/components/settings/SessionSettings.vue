<script setup lang="ts">
import { ref, computed } from 'vue'
import { useConfigStore } from '../../stores/config'

const configStore = useConfigStore()

const sessionName = ref('')
const maxHistory = computed({
  get: () => configStore.config.session.maxHistory,
  set: (val) => {
    configStore.config.session.maxHistory = val
    configStore.saveConfig()
  }
})
const autoSave = computed({
  get: () => configStore.config.session.autoSave,
  set: (val) => {
    configStore.config.session.autoSave = val
    configStore.saveConfig()
  }
})
const useCoT = computed({
  get: () => configStore.config.session.useCoT,
  set: (val) => {
    configStore.config.session.useCoT = val
    configStore.saveConfig()
  }
})

const saveSessionSettings = () => {
  configStore.saveConfig()
  console.log('Session settings saved:', {
    sessionName: sessionName.value,
    maxHistory: maxHistory.value,
    autoSave: autoSave.value,
    useCoT: useCoT.value
  })
}
</script>

<template>
  <div class="session-settings">
    <h3>会话设置</h3>
    
    <div class="form-group">
      <label>默认会话名称</label>
      <input
        v-model="sessionName"
        type="text"
        placeholder="输入会话名称"
      >
    </div>

    <div class="form-group">
      <label>最大历史记录数</label>
      <input
        v-model="maxHistory"
        type="number"
        min="10"
        max="500"
      >
    </div>

    <div class="form-group">
      <label class="checkbox-label">
        <input
          v-model="autoSave"
          type="checkbox"
        >
        <span>自动保存会话</span>
      </label>
    </div>

    <div class="form-group">
      <label class="checkbox-label">
        <input
          v-model="useCoT"
          type="checkbox"
        >
        <div class="checkbox-content">
          <span>启用 CoT 思维链模式</span>
          <p class="checkbox-desc">启用后，AI 将展示完整的思考过程，适合复杂任务</p>
        </div>
      </label>
    </div>

    <button
      class="save-btn"
      @click="saveSessionSettings"
    >
      保存设置
    </button>
  </div>
</template>

<style scoped>
.session-settings {
  padding: 0;
}

.section-title {
  font-size: 24px;
  font-weight: 600;
  color: #333;
  margin-bottom: 24px;
}

.form-group {
  margin-bottom: 20px;
}

.form-group label {
  display: block;
  font-size: 14px;
  font-weight: 500;
  color: #555;
  margin-bottom: 8px;
}

.form-group input[type="text"],
.form-group input[type="number"] {
  width: 100%;
  padding: 10px 14px;
  border: 1px solid #ccc;
  border-radius: 8px;
  font-size: 14px;
  box-sizing: border-box;
  background: #fff;
  color: #333;
}

.form-group input[type="text"]:focus,
.form-group input[type="number"]:focus {
  outline: none;
  border-color: #1976d2;
}

.checkbox-label {
  display: flex;
  align-items: center;
  cursor: pointer;
  padding: 12px;
  background: #f8f9fa;
  border-radius: 8px;
  border: 1px solid #e0e0e0;
}

.checkbox-label input[type="checkbox"] {
  margin-right: 12px;
  width: 18px;
  height: 18px;
  cursor: pointer;
  accent-color: #1976d2;
  flex-shrink: 0;
}

.checkbox-content {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.checkbox-desc {
  font-size: 12px;
  color: #666;
  margin: 0;
}

.save-btn {
  padding: 12px 24px;
  background: #1976d2;
  color: white;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  cursor: pointer;
  transition: background 0.2s;
}

.save-btn:hover {
  background: #1565c0;
}
</style>
