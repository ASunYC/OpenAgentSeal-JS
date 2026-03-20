<script setup lang="ts">
import { ref, computed } from 'vue'
import { useConfigStore } from '../../stores/config'

const configStore = useConfigStore()

const agents = computed(() => configStore.config.agents || [])

const showAddForm = ref(false)
const newAgentName = ref('')
const newAgentDescription = ref('')
const newAgentSystemPrompt = ref('')

const addAgent = () => {
  if (!newAgentName.value.trim()) return
  
  const newAgent = {
    name: newAgentName.value,
    description: newAgentDescription.value,
    systemPrompt: newAgentSystemPrompt.value,
    enabled: true,
    modelId: configStore.config.defaultModel
  }
  
  configStore.addAgent(newAgent)
  
  // Reset form
  newAgentName.value = ''
  newAgentDescription.value = ''
  newAgentSystemPrompt.value = ''
  showAddForm.value = false
}

const removeAgent = (index: number) => {
  configStore.removeAgent(index)
}

const toggleAgent = (index: number) => {
  configStore.toggleAgent(index)
}
</script>

<template>
  <div class="agent-settings">
    <div class="section-header">
      <h3>Agent 配置</h3>
      <button
        class="add-btn"
        @click="showAddForm = !showAddForm"
      >
        {{ showAddForm ? '取消' : '+ 添加 Agent' }}
      </button>
    </div>

    <!-- 添加 Agent 表单 -->
    <div
      v-if="showAddForm"
      class="add-form"
    >
      <div class="form-group">
        <label>名称</label>
        <input
          v-model="newAgentName"
          type="text"
          placeholder="输入 Agent 名称"
        >
      </div>
      <div class="form-group">
        <label>描述</label>
        <input
          v-model="newAgentDescription"
          type="text"
          placeholder="输入 Agent 描述"
        >
      </div>
      <div class="form-group">
        <label>系统提示词</label>
        <textarea
          v-model="newAgentSystemPrompt"
          rows="3"
          placeholder="输入系统提示词"
        />
      </div>
      <button
        class="submit-btn"
        @click="addAgent"
      >
        添加
      </button>
    </div>

    <!-- Agent 列表 -->
    <div class="agent-list">
      <div
        v-for="(agent, index) in agents"
        :key="index"
        class="agent-item"
        :class="{ disabled: !agent.enabled }"
      >
        <div class="agent-info">
          <div class="agent-name">
            {{ agent.name }}
          </div>
          <div class="agent-description">
            {{ agent.description || '暂无描述' }}
          </div>
        </div>
        <div class="agent-actions">
          <button
            class="toggle-btn"
            @click="toggleAgent(index)"
          >
            {{ agent.enabled ? '禁用' : '启用' }}
          </button>
          <button
            class="delete-btn"
            @click="removeAgent(index)"
          >
            删除
          </button>
        </div>
      </div>

      <div
        v-if="agents.length === 0"
        class="empty-state"
      >
        <p>暂无 Agent，点击右上角添加</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.agent-settings {
  padding: 0;
}

.section-title {
  font-size: 24px;
  font-weight: 600;
  color: #333;
  margin-bottom: 24px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.section-header h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: #333;
}

.add-btn {
  padding: 10px 20px;
  background: #1976d2;
  color: white;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  cursor: pointer;
  transition: background 0.2s;
}

.add-btn:hover {
  background: #1565c0;
}

.add-form {
  background: #f8f9fa;
  padding: 20px;
  border-radius: 12px;
  margin-bottom: 20px;
  border: 1px solid #e0e0e0;
}

.form-group {
  margin-bottom: 16px;
}

.form-group label {
  display: block;
  font-size: 14px;
  font-weight: 500;
  color: #555;
  margin-bottom: 8px;
}

.form-group input,
.form-group textarea {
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
.form-group textarea:focus {
  outline: none;
  border-color: #1976d2;
}

.submit-btn {
  padding: 10px 20px;
  background: #2e7d32;
  color: white;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  cursor: pointer;
}

.submit-btn:hover {
  background: #1b5e20;
}

.agent-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.agent-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 12px;
  transition: all 0.2s;
}

.agent-item:hover {
  border-color: #1976d2;
  box-shadow: 0 2px 8px rgba(25, 118, 210, 0.1);
}

.agent-item.disabled {
  opacity: 0.6;
  background: #f5f5f5;
}

.agent-info {
  flex: 1;
}

.agent-name {
  font-weight: 600;
  font-size: 16px;
  color: #333;
  margin-bottom: 6px;
}

.agent-description {
  font-size: 13px;
  color: #666;
}

.agent-actions {
  display: flex;
  gap: 8px;
}

.toggle-btn {
  padding: 6px 14px;
  background: #e3f2fd;
  color: #1976d2;
  border: none;
  border-radius: 6px;
  font-size: 13px;
  cursor: pointer;
}

.toggle-btn:hover {
  background: #bbdefb;
}

.delete-btn {
  padding: 6px 14px;
  background: #ffebee;
  color: #c62828;
  border: none;
  border-radius: 6px;
  font-size: 13px;
  cursor: pointer;
}

.delete-btn:hover {
  background: #ffcdd2;
}

.empty-state {
  text-align: center;
  padding: 32px;
  color: #999;
  font-size: 14px;
  background: #fafafa;
  border-radius: 12px;
  border: 1px solid #e0e0e0;
}
</style>
