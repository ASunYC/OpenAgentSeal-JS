<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useConfigStore } from './stores/config'
import ChatView from './views/ChatView.vue'

// Config store
const configStore = useConfigStore()

// 聊天框状态
const isChatOpen = ref(false)
const isExpanded = ref(false)
const chatWidth = ref(30) // 默认 30% = 1/3
const minWidth = 15 // 最小宽度百分比
const maxWidth = 80 // 最大宽度百分比（非展开状态）

// 打开聊天框
const openChat = () => {
  isChatOpen.value = true
}

// 关闭聊天框
const closeChat = () => {
  isChatOpen.value = false
  isExpanded.value = false
}

// 切换展开/收缩
const toggleExpand = () => {
  isExpanded.value = !isExpanded.value
}

// 拖拽状态
const isDragging = ref(false)
const startX = ref(0)
const startWidth = ref(0)

// 计算样式
const chatStyle = computed(() => {
  if (isExpanded.value) {
    return { width: '100%' }
  }
  return { width: `${chatWidth.value}%` }
})

// 开始拖拽
const startDrag = (e: MouseEvent) => {
  if (isExpanded.value) return
  isDragging.value = true
  startX.value = e.clientX
  startWidth.value = chatWidth.value
  document.body.style.cursor = 'col-resize'
  document.body.style.userSelect = 'none'
}

// 拖拽中
const onDrag = (e: MouseEvent) => {
  if (!isDragging.value) return
  const deltaX = e.clientX - startX.value
  const containerWidth = window.innerWidth
  const deltaPercent = (deltaX / containerWidth) * 100
  let newWidth = startWidth.value - deltaPercent
  newWidth = Math.max(minWidth, Math.min(maxWidth, newWidth))
  chatWidth.value = newWidth
}

// 结束拖拽
const stopDrag = () => {
  isDragging.value = false
  document.body.style.cursor = ''
  document.body.style.userSelect = ''
}

// 添加全局事件监听
onMounted(async () => {
  document.addEventListener('mousemove', onDrag)
  document.addEventListener('mouseup', stopDrag)
  
  // Initialize server config after loading from localStorage
  try {
    await configStore.initializeServerConfig()
  } catch (err) {
    console.error('[App] Failed to initialize server config:', err)
  }
})

onUnmounted(() => {
  document.removeEventListener('mousemove', onDrag)
  document.removeEventListener('mouseup', stopDrag)
})
</script>

<template>
  <div class="app-container">
    <!-- 左侧空白区域 -->
    <div
      class="left-panel"
      :style="{ width: isChatOpen && !isExpanded ? `${100 - chatWidth}%` : '100%' }"
    >
      <!-- 这里可以放置其他内容 -->
    </div>

    <!-- 拖拽分隔线 -->
    <div
      v-if="isChatOpen && !isExpanded"
      class="resizer"
      :class="{ dragging: isDragging }"
      @mousedown="startDrag"
    >
      <div class="resizer-line" />
    </div>

    <!-- 右侧聊天框 -->
    <div
      v-if="isChatOpen"
      class="chat-panel"
      :style="chatStyle"
    >
      <ChatView
        :is-expanded="isExpanded"
        @toggle-expand="toggleExpand"
        @close="closeChat"
      />
    </div>

    <!-- 聊天按钮（当聊天框关闭时显示） -->
    <button
      v-if="!isChatOpen"
      class="chat-toggle-btn"
      title="打开聊天"
      @click="openChat"
    >
      💬
    </button>
  </div>
</template>

<style scoped>
.app-container {
  display: flex;
  width: 100%;
  height: 100%;
  overflow: hidden;
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
}

.left-panel {
  flex: 1;
  height: 100%;
  background: #f8f9fa;
  transition: width 0.1s ease;
  overflow: hidden;
}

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

/* 聊天面板 */
.chat-panel {
  height: 100%;
  background: white;
  box-shadow: -2px 0 8px rgba(0, 0, 0, 0.1);
  transition: width 0.3s ease;
  overflow: hidden;
}

/* 聊天按钮 */
.chat-toggle-btn {
  position: fixed;
  top: 20px;
  right: 20px;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: #007bff;
  border: none;
  color: white;
  font-size: 24px;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(0, 123, 255, 0.3);
  transition: all 0.2s ease;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
}

.chat-toggle-btn:hover {
  background: #0056b3;
  transform: scale(1.05);
  box-shadow: 0 6px 16px rgba(0, 123, 255, 0.4);
}
</style>

<style>
/* 全局样式 - 防止滚动条 */
html, body {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
}

* {
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
</style>