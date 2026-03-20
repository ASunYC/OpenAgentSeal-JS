<script setup lang="ts">
import { ref } from 'vue'

const tasks = ref([
  { id: 1, name: '数据备份', cron: '0 2 * * *', enabled: true },
  { id: 2, name: '日志清理', cron: '0 3 * * 0', enabled: false },
  { id: 3, name: '模型更新', cron: '0 4 1 * *', enabled: true }
])

const showAddForm = ref(false)
const newTaskName = ref('')
const newTaskCron = ref('')

const addTask = () => {
  if (!newTaskName.value.trim() || !newTaskCron.value.trim()) return
  
  tasks.value.push({
    id: Date.now(),
    name: newTaskName.value,
    cron: newTaskCron.value,
    enabled: true
  })
  
  newTaskName.value = ''
  newTaskCron.value = ''
  showAddForm.value = false
}

const removeTask = (id: number) => {
  tasks.value = tasks.value.filter(t => t.id !== id)
}

const toggleTask = (id: number) => {
  const task = tasks.value.find(t => t.id === id)
  if (task) {
    task.enabled = !task.enabled
  }
}
</script>

<template>
  <div class="scheduled-task-settings">
    <div class="section-header">
      <h3>定时任务配置</h3>
      <button
        class="add-btn"
        @click="showAddForm = !showAddForm"
      >
        {{ showAddForm ? '取消' : '+ 添加任务' }}
      </button>
    </div>

    <!-- 添加任务表单 -->
    <div
      v-if="showAddForm"
      class="add-form"
    >
      <div class="form-group">
        <label>任务名称</label>
        <input
          v-model="newTaskName"
          type="text"
          placeholder="输入任务名称"
        >
      </div>
      <div class="form-group">
        <label>Cron 表达式</label>
        <input
          v-model="newTaskCron"
          type="text"
          placeholder="例如：0 2 * * *"
        >
      </div>
      <button
        class="submit-btn"
        @click="addTask"
      >
        添加
      </button>
    </div>

    <!-- 任务列表 -->
    <div class="task-list">
      <div
        v-for="task in tasks"
        :key="task.id"
        class="task-item"
        :class="{ disabled: !task.enabled }"
      >
        <div class="task-info">
          <div class="task-name">
            {{ task.name }}
          </div>
          <div class="task-cron">
            {{ task.cron }}
          </div>
        </div>
        <div class="task-actions">
          <button
            class="toggle-btn"
            @click="toggleTask(task.id)"
          >
            {{ task.enabled ? '禁用' : '启用' }}
          </button>
          <button
            class="delete-btn"
            @click="removeTask(task.id)"
          >
            删除
          </button>
        </div>
      </div>

      <div
        v-if="tasks.length === 0"
        class="empty-state"
      >
        <p>暂无定时任务配置</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.scheduled-task-settings {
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

.task-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.task-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 12px;
  transition: all 0.2s;
}

.task-item:hover {
  border-color: #1976d2;
  box-shadow: 0 2px 8px rgba(25, 118, 210, 0.1);
}

.task-item.disabled {
  opacity: 0.6;
  background: #f5f5f5;
}

.task-info {
  flex: 1;
}

.task-name {
  font-weight: 600;
  font-size: 16px;
  color: #333;
  margin-bottom: 6px;
}

.task-cron {
  font-size: 13px;
  color: #666;
  font-family: monospace;
}

.task-actions {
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