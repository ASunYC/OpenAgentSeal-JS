<template>
  <div class="overview-canvas">
    <h2 class="section-title">
      总览
    </h2>
    <div class="canvas-container">
      <canvas
        ref="canvasRef"
        :width="canvasWidth"
        :height="canvasHeight"
        @mousemove="handleMouseMove"
        @mouseleave="handleMouseLeave"
        @dblclick="handleDoubleClick"
      />
      <!-- Agent 悬停提示 -->
      <div
        v-if="hoveredAgent"
        class="agent-tooltip"
        :style="tooltipStyle"
      >
        <div class="tooltip-name">
          {{ hoveredAgent.name }}
        </div>
        <div class="tooltip-status">
          {{ getStatusText(hoveredAgent.status) }}
        </div>
        <div
          v-if="hoveredAgent.currentTask"
          class="tooltip-task"
        >
          当前任务：{{ hoveredAgent.currentTask }}
        </div>
      </div>
    </div>
    <!-- 状态图例 -->
    <div class="status-legend">
      <div class="legend-item">
        <span class="legend-icon">💭</span>
        <span>思考中</span>
      </div>
      <div class="legend-item">
        <span class="legend-icon">💻</span>
        <span>编码中</span>
      </div>
      <div class="legend-item">
        <span class="legend-icon">📝</span>
        <span>文档中</span>
      </div>
      <div class="legend-item">
        <span class="legend-icon">💬</span>
        <span>对话中</span>
      </div>
      <div class="legend-item">
        <span class="legend-icon">😴</span>
        <span>空闲</span>
      </div>
    </div>
    <!-- 统计信息 -->
    <div class="stats-container">
      <div class="stat-card">
        <div class="stat-value">
          {{ agentCount }}
        </div>
        <div class="stat-label">
          Agent 总数
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-value">
          {{ activeTaskCount }}
        </div>
        <div class="stat-label">
          活跃任务
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-value">
          {{ idleAgentCount }}
        </div>
        <div class="stat-label">
          空闲 Agent
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useConfigStore } from '../../stores/config';

// 定义本地 Agent 配置类型（避免引用服务器端代码）
interface AgentConfig {
  id: string;
  name: string;
  avatar?: string;
  model?: string;
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
  skills?: string[];
  mcpServers?: string[];
  memoryEnabled?: boolean;
  autoSave?: boolean;
}

// 定义本地 Agent 显示类型
interface AgentDisplay {
  id: string;
  name: string;
  status: 'thinking' | 'writing' | 'documenting' | 'speaking' | 'idle' | 'error';
  avatar?: string;
  position: { x: number; y: number };
  currentTask?: string;
  config: AgentConfig;
}

const router = useRouter();
const configStore = useConfigStore();

// Canvas 配置
const canvasRef = ref<HTMLCanvasElement | null>(null);
const canvasWidth = ref(800);
const canvasHeight = ref(400);
const ctx = ref<CanvasRenderingContext2D | null>(null);

// Agent 数据
const agents = ref<AgentDisplay[]>([]);
const hoveredAgent = ref<AgentDisplay | null>(null);
const mousePos = ref({ x: 0, y: 0 });

// 动画状态
const animationId = ref<number | null>(null);
const isPaused = ref(false);

// 计算属性
const tooltipStyle = computed(() => ({
  left: `${mousePos.value.x + 10}px`,
  top: `${mousePos.value.y - 40}px`,
}));

const agentCount = computed(() => agents.value.length);
const activeTaskCount = computed(() =>
  agents.value.filter(a => a.status !== 'idle').length
);
const idleAgentCount = computed(() =>
  agents.value.filter(a => a.status === 'idle').length
);

// 状态图标映射
const statusIcons: Record<string, string> = {
  thinking: '💭',
  writing: '💻',
  documenting: '📝',
  speaking: '💬',
  idle: '😴',
  error: '❌',
};

// 获取状态文本
const getStatusText = (status: string) => {
  const statusMap: Record<string, string> = {
    thinking: '思考中',
    writing: '编码中',
    documenting: '文档中',
    speaking: '对话中',
    idle: '空闲',
    error: '错误',
  };
  return statusMap[status] || status;
};

// 生成默认机器人头像
const generateAvatar = (agentId: string) => {
  const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8', '#F7DC6F'];
  const color = colors[agentId.length % colors.length];
  return `data:image/svg+xml,${encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="60" height="60" viewBox="0 0 60 60">
      <circle cx="30" cy="30" r="28" fill="${color}" stroke="#fff" stroke-width="2"/>
      <circle cx="20" cy="24" r="4" fill="#fff"/>
      <circle cx="40" cy="24" r="4" fill="#fff"/>
      <path d="M 20 38 Q 30 45 40 38" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>
    </svg>
  `)}`;
};

// 初始化 Agent 位置
const initializeAgents = () => {
  agents.value = configStore.config.agents.map((agent, index) => ({
    id: agent.id,
    name: agent.name,
    status: 'idle' as const,
    avatar: agent.avatar === 'default' ? generateAvatar(agent.id) : agent.avatar,
    position: {
      x: 100 + (index % 4) * 180,
      y: 100 + Math.floor(index / 4) * 120,
    },
    currentTask: undefined,
    config: agent,
  }));
};

// 绘制 Agent
const drawAgent = (agent: AgentDisplay) => {
  if (!ctx.value) return;

  const { x, y } = agent.position;
  const size = 50;

  // 绘制头像背景
  ctx.value.beginPath();
  ctx.value.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.value.fillStyle = '#fff';
  ctx.value.fill();
  ctx.value.strokeStyle = hoveredAgent.value?.id === agent.id ? '#4a9eff' : '#ccc';
  ctx.value.lineWidth = hoveredAgent.value?.id === agent.id ? 3 : 2;
  ctx.value.stroke();

  // 绘制状态图标
  ctx.value.font = '20px Arial';
  ctx.value.textAlign = 'center';
  ctx.value.textBaseline = 'middle';
  ctx.value.fillStyle = '#333';
  ctx.value.fillText(
    statusIcons[agent.status] || '😴',
    x + size / 2,
    y + size / 2
  );

  // 绘制名称
  ctx.value.font = '12px Arial';
  ctx.value.fillStyle = '#555';
  ctx.value.fillText(agent.name, x + size / 2, y + size + 15);
};

// 绘制连线（可选：显示 Agent 之间的关系）
const drawConnections = () => {
  if (!ctx.value || agents.value.length < 2) return;

  ctx.value.strokeStyle = 'rgba(74, 158, 255, 0.2)';
  ctx.value.lineWidth = 1;

  for (let i = 0; i < agents.value.length; i++) {
    for (let j = i + 1; j < agents.value.length; j++) {
      const a1 = agents.value[i];
      const a2 = agents.value[j];
      ctx.value.beginPath();
      ctx.value.moveTo(a1.position.x + 25, a1.position.y + 25);
      ctx.value.lineTo(a2.position.x + 25, a2.position.y + 25);
      ctx.value.stroke();
    }
  }
};

// 动画循环
const animate = () => {
  if (!ctx.value || !canvasRef.value) return;

  // 清空画布
  ctx.value.clearRect(0, 0, canvasWidth.value, canvasHeight.value);

  // 绘制背景网格
  drawGrid();

  // 绘制连线
  drawConnections();

  // 绘制所有 Agent
  agents.value.forEach(agent => {
    if (!isPaused.value) {
      // 简单的浮动动画
      agent.position.y += Math.sin(Date.now() / 1000 + agent.id.length) * 0.5;
    }
    drawAgent(agent);
  });

  animationId.value = requestAnimationFrame(animate);
};

// 绘制背景网格
const drawGrid = () => {
  if (!ctx.value) return;

  ctx.value.strokeStyle = 'rgba(0, 0, 0, 0.08)';
  ctx.value.lineWidth = 1;

  const gridSize = 40;
  for (let x = 0; x < canvasWidth.value; x += gridSize) {
    ctx.value.beginPath();
    ctx.value.moveTo(x, 0);
    ctx.value.lineTo(x, canvasHeight.value);
    ctx.value.stroke();
  }
  for (let y = 0; y < canvasHeight.value; y += gridSize) {
    ctx.value.beginPath();
    ctx.value.moveTo(0, y);
    ctx.value.lineTo(canvasWidth.value, y);
    ctx.value.stroke();
  }
};

// 鼠标事件处理
const handleMouseMove = (e: MouseEvent) => {
  if (!canvasRef.value) return;

  const rect = canvasRef.value.getBoundingClientRect();
  mousePos.value = {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top,
  };

  // 检查是否悬停在 Agent 上
  const hovered = agents.value.find(agent => {
    const { x, y } = agent.position;
    const size = 50;
    return (
      mousePos.value.x >= x &&
      mousePos.value.x <= x + size &&
      mousePos.value.y >= y &&
      mousePos.value.y <= y + size + 20
    );
  });

  hoveredAgent.value = hovered || null;
  isPaused.value = !!hovered;
};

const handleMouseLeave = () => {
  hoveredAgent.value = null;
  isPaused.value = false;
};

const handleDoubleClick = () => {
  if (hoveredAgent.value) {
    // 进入该 Agent 的会话
    router.push(`/chat/${hoveredAgent.value.id}`);
  }
};

// WebSocket 连接
let ws: WebSocket | null = null;

const connectWebSocket = () => {
  ws = new WebSocket('ws://localhost:3000');

  ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    if (data.type === 'agent:status') {
      const agent = agents.value.find(a => a.id === data.agentId);
      if (agent) {
        agent.status = data.status.status;
        agent.currentTask = data.status.currentTask;
      }
    }
  };

  ws.onerror = (error) => {
    console.error('WebSocket error:', error);
  };
};

// 生命周期
onMounted(() => {
  if (canvasRef.value) {
    ctx.value = canvasRef.value.getContext('2d');
    initializeAgents();
    animate();
    connectWebSocket();
  }
});

onUnmounted(() => {
  if (animationId.value) {
    cancelAnimationFrame(animationId.value);
  }
  if (ws) {
    ws.close();
  }
});

// 监听配置变化
watch(() => configStore.config.agents, initializeAgents, { deep: true });
</script>

<style scoped>
.overview-canvas {
  padding: 20px;
}

.section-title {
  font-size: 24px;
  font-weight: 600;
  color: #333;
  margin-bottom: 20px;
}

.canvas-container {
  position: relative;
  background: #f0f0f0;
  border-radius: 12px;
  overflow: hidden;
  margin-bottom: 20px;
  border: 1px solid #e0e0e0;
}

canvas {
  display: block;
  cursor: pointer;
}

.agent-tooltip {
  position: absolute;
  background: rgba(0, 0, 0, 0.85);
  border: 1px solid #ccc;
  border-radius: 8px;
  padding: 12px;
  pointer-events: none;
  z-index: 100;
  min-width: 150px;
}

.tooltip-name {
  font-weight: 600;
  color: #ffffff;
  margin-bottom: 4px;
}

.tooltip-status {
  color: #4a9eff;
  font-size: 12px;
  margin-bottom: 4px;
}

.tooltip-task {
  color: #ccc;
  font-size: 11px;
}

.status-legend {
  display: flex;
  gap: 20px;
  margin-bottom: 20px;
  padding: 16px;
  background: #f8f9fa;
  border-radius: 8px;
  border: 1px solid #e0e0e0;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #555;
  font-size: 14px;
}

.legend-icon {
  font-size: 18px;
}

.stats-container {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}

.stat-card {
  background: #f8f9fa;
  border-radius: 8px;
  padding: 20px;
  text-align: center;
  border: 1px solid #e0e0e0;
}

.stat-value {
  font-size: 32px;
  font-weight: 700;
  color: #1976d2;
  margin-bottom: 8px;
}

.stat-label {
  font-size: 14px;
  color: #666;
}
</style>