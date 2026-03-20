<script setup lang="ts">
import { ref } from 'vue'

const mcpServers = ref([
  { id: 1, name: 'GitHub', url: 'https://api.github.com', enabled: true, token: '***' },
  { id: 2, name: 'Weather', url: 'https://api.weather.com', enabled: false, token: '' },
  { id: 3, name: 'File System', url: 'local', enabled: true, token: '' }
])

const showAddForm = ref(false)
const newServerName = ref('')
const newServerUrl = ref('')
const newServerToken = ref('')

const addServer = () => {
  if (!newServerName.value.trim() || !newServerUrl.value.trim()) return
  
  mcpServers.value.push({
    id: Date.now(),
    name: newServerName.value,
    url: newServerUrl.value,
    enabled: true,
    token: newServerToken.value || ''
  })
  
  newServerName.value = ''
  newServerUrl.value = ''
  newServerToken.value = ''
  showAddForm.value = false
}

const removeServer = (id: number) => {
  mcpServers.value = mcpServers.value.filter(s => s.id !== id)
}

const toggleServer = (id: number) => {
  const server = mcpServers.value.find(s => s.id === id)
  if (server) {
    server.enabled = !server.enabled
  }
}
</script>

<template>
  <div class="mcp-settings">
    <div class="section-header">
      <h3>MCP 服务器配置</h3>
      <button
        class="add-btn"
        @click="showAddForm = !showAddForm"
      >
        {{ showAddForm ? '取消' : '+ 添加服务器' }}
      </button>
    </div>

    <!-- 添加服务器表单 -->
    <div
      v-if="showAddForm"
      class="add-form"
    >
      <div class="form-group">
        <label>名称</label>
        <input
          v-model="newServerName"
          type="text"
          placeholder="输入服务器名称"
        >
      </div>
      <div class="form-group">
        <label>URL</label>
        <input
          v-model="newServerUrl"
          type="text"
          placeholder="输入服务器 URL"
        >
      </div>
      <div class="form-group">
        <label>Token (可选)</label>
        <input
          v-model="newServerToken"
          type="password"
          placeholder="输入访问 Token"
        >
      </div>
      <button
        class="submit-btn"
        @click="addServer"
      >
        添加
      </button>
    </div>

    <!-- 服务器列表 -->
    <div class="server-list">
      <div
        v-for="server in mcpServers"
        :key="server.id"
        class="server-item"
        :class="{ disabled: !server.enabled }"
      >
        <div class="server-info">
          <div class="server-name">
            {{ server.name }}
          </div>
          <div class="server-url">
            {{ server.url }}
          </div>
        </div>
        <div class="server-actions">
          <button
            class="toggle-btn"
            @click="toggleServer(server.id)"
          >
            {{ server.enabled ? '禁用' : '启用' }}
          </button>
          <button
            class="delete-btn"
            @click="removeServer(server.id)"
          >
            删除
          </button>
        </div>
      </div>

      <div
        v-if="mcpServers.length === 0"
        class="empty-state"
      >
        <p>暂无 MCP 服务器配置</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mcp-settings {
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

.form-group input {
  width: 100%;
  padding: 10px 14px;
  border: 1px solid #ccc;
  border-radius: 8px;
  font-size: 14px;
  box-sizing: border-box;
  background: #fff;
  color: #333;
}

.form-group input:focus {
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

.server-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.server-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 12px;
  transition: all 0.2s;
}

.server-item:hover {
  border-color: #1976d2;
  box-shadow: 0 2px 8px rgba(25, 118, 210, 0.1);
}

.server-item.disabled {
  opacity: 0.6;
  background: #f5f5f5;
}

.server-info {
  flex: 1;
}

.server-name {
  font-weight: 600;
  font-size: 16px;
  color: #333;
  margin-bottom: 6px;
}

.server-url {
  font-size: 13px;
  color: #666;
}

.server-actions {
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
