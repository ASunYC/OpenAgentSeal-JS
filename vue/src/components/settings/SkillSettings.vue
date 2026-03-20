<script setup lang="ts">
import { ref } from 'vue'

const skills = ref([
  { id: 1, name: '代码执行', enabled: true, description: '允许执行 Python/Node.js 代码' },
  { id: 2, name: '文件操作', enabled: true, description: '允许读写文件' },
  { id: 3, name: '网络请求', enabled: false, description: '允许发送 HTTP 请求' },
  { id: 4, name: '数据库访问', enabled: false, description: '允许访问数据库' }
])

const toggleSkill = (id: number) => {
  const skill = skills.value.find(s => s.id === id)
  if (skill) {
    skill.enabled = !skill.enabled
  }
}
</script>

<template>
  <div class="skill-settings">
    <h3>技能配置</h3>
    
    <div class="skill-list">
      <div
        v-for="skill in skills"
        :key="skill.id"
        class="skill-item"
      >
        <div class="skill-info">
          <div class="skill-name">
            {{ skill.name }}
          </div>
          <div class="skill-description">
            {{ skill.description }}
          </div>
        </div>
        <label class="switch">
          <input
            type="checkbox"
            :checked="skill.enabled"
            @change="toggleSkill(skill.id)"
          >
          <span class="slider" />
        </label>
      </div>
    </div>

    <div
      v-if="skills.length === 0"
      class="empty-state"
    >
      <p>暂无技能配置</p>
    </div>
  </div>
</template>

<style scoped>
.skill-settings {
  padding: 0;
}

.section-title {
  font-size: 24px;
  font-weight: 600;
  color: #333;
  margin-bottom: 24px;
}

.skill-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.skill-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  background: #fff;
  border-radius: 12px;
  border: 1px solid #e0e0e0;
  transition: all 0.2s;
}

.skill-item:hover {
  border-color: #1976d2;
  box-shadow: 0 2px 8px rgba(25, 118, 210, 0.1);
}

.skill-info {
  flex: 1;
}

.skill-name {
  font-weight: 600;
  font-size: 16px;
  color: #333;
  margin-bottom: 6px;
}

.skill-description {
  font-size: 13px;
  color: #666;
}

/* Toggle Switch */
.switch {
  position: relative;
  display: inline-block;
  width: 50px;
  height: 28px;
}

.switch input {
  opacity: 0;
  width: 0;
  height: 0;
}

.slider {
  position: absolute;
  cursor: pointer;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: #ccc;
  transition: 0.3s;
  border-radius: 28px;
}

.slider:before {
  position: absolute;
  content: "";
  height: 22px;
  width: 22px;
  left: 3px;
  bottom: 3px;
  background-color: white;
  transition: 0.3s;
  border-radius: 50%;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
}

input:checked + .slider {
  background-color: #1976d2;
}

input:checked + .slider:before {
  transform: translateX(22px);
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
