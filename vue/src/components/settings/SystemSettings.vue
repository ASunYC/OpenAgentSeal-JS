<script setup lang="ts">
import { ref } from 'vue'

const apiEndpoint = ref('http://localhost:3001')
const wsEndpoint = ref('ws://localhost:3001/ws')
const theme = ref('light')
const language = ref('zh-CN')

const saveSystemSettings = () => {
  console.log('System settings saved:', {
    apiEndpoint: apiEndpoint.value,
    wsEndpoint: wsEndpoint.value,
    theme: theme.value,
    language: language.value
  })
}
</script>

<template>
  <div class="system-settings">
    <h3>系统设置</h3>
    
    <div class="form-group">
      <label>API 端点</label>
      <input
        v-model="apiEndpoint"
        type="text"
        placeholder="输入 API 端点地址"
      >
    </div>

    <div class="form-group">
      <label>WebSocket 端点</label>
      <input
        v-model="wsEndpoint"
        type="text"
        placeholder="输入 WebSocket 端点地址"
      >
    </div>

    <div class="form-group">
      <label>主题</label>
      <select
        v-model="theme"
        class="form-select"
      >
        <option value="light">
          浅色
        </option>
        <option value="dark">
          深色
        </option>
      </select>
    </div>

    <div class="form-group">
      <label>语言</label>
      <select
        v-model="language"
        class="form-select"
      >
        <option value="zh-CN">
          简体中文
        </option>
        <option value="en-US">
          English
        </option>
      </select>
    </div>

    <button
      class="save-btn"
      @click="saveSystemSettings"
    >
      保存设置
    </button>
  </div>
</template>

<style scoped>
.system-settings {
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

.form-group input,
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

.form-group input:focus,
.form-select:focus {
  outline: none;
  border-color: #1976d2;
}

.form-select {
  cursor: pointer;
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