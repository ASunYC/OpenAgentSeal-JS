<script setup lang="ts">
import { ref } from 'vue'

const logLevel = ref('info')
const maxLogSize = ref(10)
const enableConsole = ref(true)
const enableFile = ref(true)

const saveLogSettings = () => {
  console.log('Log settings saved:', {
    logLevel: logLevel.value,
    maxLogSize: maxLogSize.value,
    enableConsole: enableConsole.value,
    enableFile: enableFile.value
  })
}
</script>

<template>
  <div class="log-settings">
    <h3>日志设置</h3>
    
    <div class="form-group">
      <label>日志级别</label>
      <select
        v-model="logLevel"
        class="form-select"
      >
        <option value="debug">
          Debug
        </option>
        <option value="info">
          Info
        </option>
        <option value="warn">
          Warn
        </option>
        <option value="error">
          Error
        </option>
      </select>
    </div>

    <div class="form-group">
      <label>最大日志文件大小 (MB)</label>
      <input
        v-model="maxLogSize"
        type="number"
        min="1"
        max="100"
      >
    </div>

    <div class="form-group">
      <label class="checkbox-label">
        <input
          v-model="enableConsole"
          type="checkbox"
        >
        <span>启用控制台日志</span>
      </label>
    </div>

    <div class="form-group">
      <label class="checkbox-label">
        <input
          v-model="enableFile"
          type="checkbox"
        >
        <span>启用文件日志</span>
      </label>
    </div>

    <button
      class="save-btn"
      @click="saveLogSettings"
    >
      保存设置
    </button>
  </div>
</template>

<style scoped>
.log-settings {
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

.form-group input[type="number"],
.form-select {
  width: 100%;
  padding: 10px 14px;
  border: 1px solid #ccc;
  border-radius: 8px;
  font-size: 14px;
  box-sizing: border-box;
  background: #fff;
  color: #333;
}

.form-group input[type="number"]:focus,
.form-select:focus {
  outline: none;
  border-color: #1976d2;
}

.form-select {
  cursor: pointer;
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