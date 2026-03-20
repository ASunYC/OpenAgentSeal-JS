<template>
  <div
    v-show="isVisible"
    class="settings-panel"
    :style="{ width: panelWidth + 'px' }"
  >
    <!-- 左侧拖拽手柄 -->
    <div
      class="resizer"
      :class="{ dragging: isDragging }"
      @mousedown="startDrag"
    >
      <div class="resizer-line" />
    </div>
    
    <div class="settings-sidebar">
      <div class="sidebar-header">
        <h3>设置</h3>
        <button
          class="close-btn"
          @click="emit('close')"
        >
          ×
        </button>
      </div>
      <div
        v-for="menu in menus"
        :key="menu.id"
        :class="['menu-item', { active: currentMenu === menu.id }]"
        @click="currentMenu = menu.id"
      >
        <span class="menu-icon">{{ menu.icon }}</span>
        <span class="menu-label">{{ menu.label }}</span>
      </div>
    </div>
    <div class="settings-content">
      <component :is="currentComponent" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import OverviewCanvas from './OverviewCanvas.vue';
import UserSettings from './UserSettings.vue';
import ModelSettings from './ModelSettings.vue';
import AgentSettings from './AgentSettings.vue';
import SessionSettings from './SessionSettings.vue';
import SkillSettings from './SkillSettings.vue';
import MCPSettings from './MCPSettings.vue';
import SystemSettings from './SystemSettings.vue';
import LobbySettings from './LobbySettings.vue';
import LogSettings from './LogSettings.vue';
import ScheduledTaskSettings from './ScheduledTaskSettings.vue';

const props = defineProps<{
  isVisible: boolean;
  defaultMenuId?: string | null;
}>();

const emit = defineEmits<{
  close: [];
}>();

// 监听 defaultMenuId 变化
watch(() => props.defaultMenuId, (newId) => {
  if (newId) {
    currentMenu.value = newId;
  }
}, { immediate: true });

// 菜单配置
const menus = [
  { id: 'overview', label: '总览', icon: '🏠', component: OverviewCanvas },
  { id: 'user', label: '用户设置', icon: '👤', component: UserSettings },
  { id: 'models', label: '模型设置', icon: '🤖', component: ModelSettings },
  { id: 'agents', label: 'Agent 设置', icon: '👥', component: AgentSettings },
  { id: 'sessions', label: '会话设置', icon: '💬', component: SessionSettings },
  { id: 'skills', label: '技能设置', icon: '🛠️', component: SkillSettings },
  { id: 'mcp', label: 'MCP 设置', icon: '🔌', component: MCPSettings },
  { id: 'lobby', label: '大厅设置', icon: '🏢', component: LobbySettings },
  { id: 'logs', label: '日志设置', icon: '📋', component: LogSettings },
  { id: 'scheduled', label: '定时任务', icon: '🕐', component: ScheduledTaskSettings },
  { id: 'system', label: '系统设置', icon: '⚙️', component: SystemSettings },
];

const currentMenu = ref('overview');

const currentComponent = computed(() => {
  const menu = menus.find(m => m.id === currentMenu.value);
  return menu?.component || OverviewCanvas;
});

// 拖拽相关
const isDragging = ref(false)
const startX = ref(0)
const startWidth = ref(0)
const panelWidth = ref(1000) // 默认宽度（像素）
const minWidth = 500 // 最小宽度
const maxWidth = 1200 // 最大宽度

// 开始拖拽
const startDrag = (e: MouseEvent) => {
  isDragging.value = true
  startX.value = e.clientX
  startWidth.value = panelWidth.value
  document.body.style.cursor = 'col-resize'
  document.body.style.userSelect = 'none'
  // 添加事件监听
  document.addEventListener('mousemove', onDrag)
  document.addEventListener('mouseup', stopDrag)
}

// 拖拽中
const onDrag = (e: MouseEvent) => {
  if (!isDragging.value) return
  const deltaX = e.clientX - startX.value
  let newWidth = startWidth.value - deltaX
  newWidth = Math.max(minWidth, Math.min(maxWidth, newWidth))
  panelWidth.value = newWidth
}

// 结束拖拽
const stopDrag = () => {
  isDragging.value = false
  document.body.style.cursor = ''
  document.body.style.userSelect = ''
  // 移除事件监听
  document.removeEventListener('mousemove', onDrag)
  document.removeEventListener('mouseup', stopDrag)
}

// ESC 键关闭
const handleKeyDown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && props.isVisible) {
    emit('close');
  }
};

onMounted(() => {
  document.addEventListener('keydown', handleKeyDown);
});

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeyDown);
  // 清理拖拽事件
  document.removeEventListener('mousemove', onDrag)
  document.removeEventListener('mouseup', stopDrag)
});
</script>

<style scoped>
/* 拖拽分隔线 */
.resizer {
  width: 8px;
  height: 100%;
  cursor: col-resize;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  z-index: 10;
  flex-shrink: 0;
}

.resizer-line {
  width: 2px;
  height: 40px;
  background: #ccc;
  border-radius: 1px;
  transition: background 0.2s ease;
}

.resizer:hover .resizer-line,
.resizer.dragging .resizer-line {
  background: #007bff;
}

.settings-panel {
  position: fixed;
  right: 0;
  top: 0;
  height: 100vh;
  background: #fff;
  border-left: 1px solid #e0e0e0;
  display: flex;
  z-index: 1000;
  box-shadow: -2px 0 8px rgba(0, 0, 0, 0.1);
  transition: width 0.1s ease;
}

.settings-sidebar {
  width: 180px;
  background: #f8f9fa;
  border-right: 1px solid #e0e0e0;
  display: flex;
  flex-direction: column;
}

.sidebar-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  border-bottom: 1px solid #e0e0e0;
}

.sidebar-header h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.sidebar-header .close-btn {
  background: none;
  border: none;
  font-size: 20px;
  cursor: pointer;
  color: #666;
  padding: 0;
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  transition: background 0.2s;
}

.sidebar-header .close-btn:hover {
  background: #e0e0e0;
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  cursor: pointer;
  transition: all 0.2s;
  color: #555;
  border-left: 3px solid transparent;
}

.menu-item:hover {
  background: #e9ecef;
  color: #333;
}

.menu-item.active {
  background: #e3f2fd;
  color: #1976d2;
  border-left-color: #1976d2;
}

.menu-icon {
  font-size: 16px;
  width: 24px;
  text-align: center;
}

.menu-label {
  font-size: 13px;
  font-weight: 500;
}

.settings-content {
  flex: 1;
  min-width: 400px;
  padding: 20px;
  overflow-y: auto;
  background: #fff;
}
</style>