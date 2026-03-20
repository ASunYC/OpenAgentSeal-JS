<script setup lang="ts">
import { ref } from 'vue'

const lobbyName = ref('默认大厅')
const maxAgents = ref(10)
const autoApprove = ref(false)

const saveLobbySettings = () => {
  console.log('Lobby settings saved:', {
    lobbyName: lobbyName.value,
    maxAgents: maxAgents.value,
    autoApprove: autoApprove.value
  })
}
</script>

<template>
  <div class="lobby-settings">
    <h3>大厅设置</h3>
    
    <div class="form-group">
      <label>大厅名称</label>
      <input
        v-model="lobbyName"
        type="text"
        placeholder="输入大厅名称"
      >
    </div>

    <div class="form-group">
      <label>最大 Agent 数量</label>
      <input
        v-model="maxAgents"
        type="number"
        min="1"
        max="100"
      >
    </div>

    <div class="form-group">
      <label class="checkbox-label">
        <input
          v-model="autoApprove"
          type="checkbox"
        >
        <span>自动批准 Agent 加入</span>
      </label>
    </div>

    <button
      class="save-btn"
      @click="saveLobbySettings"
    >
      保存设置
    </button>
  </div>
</template>

<style scoped>
.lobby-settings {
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