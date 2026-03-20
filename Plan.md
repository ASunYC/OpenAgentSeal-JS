# OpenAgentSeal 工程改造计划

## 项目概述

OpenAgentSeal 是一个基于 Vue 3 + Koa 的 AI 智能助手系统，支持多 Agent 管理、思维链推理、记忆系统等核心功能。

**当前状态**：Phase 1-7 已完成

---

## 系统架构

```
┌─────────────────────────────────────────────────────────────┐
│                        Vue Frontend                          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │  ChatView   │  │SettingsPanel│  │   OverviewCanvas    │  │
│  └─────────────┘  └─────────────┘  └─────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                      Koa Server (Node.js)                    │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │   API Routes│  │AgentManager │  │   Memory System     │  │
│  └─────────────┘  └─────────────┘  └─────────────────────┘  │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │  TaskQueue  │  │   Logger    │  │   WebSocket         │  │
│  └─────────────┘  └─────────────┘  └─────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

---

## 目录结构

### Server 端
```
server/
├── src/
│   ├── core/                    # 核心类
│   │   ├── agent-manager.ts     # Agent 管理器
│   │   ├── task.ts              # 任务定义
│   │   ├── task-queue.ts        # 任务队列
│   │   └── config-manager.ts    # 配置管理器
│   ├── memory/                  # 记忆系统
│   │   ├── short-term-memory.ts # 短期记忆（窗口机制）
│   │   ├── long-term-memory.ts  # 长期记忆（SQLite）
│   │   ├── temporal-graph-rag.ts# 时序 Graph RAG
│   │   └── memory-manager.ts    # 记忆管理器
│   ├── cot/                     # 思维链系统
│   │   ├── cot-engine.ts        # CoT 引擎
│   │   ├── react-engine.ts      # ReAct 引擎
│   │   ├── step-iterator.ts     # 步骤迭代器
│   │   ├── step-branching.ts    # 步骤分支
│   │   └── cot-memory-integration.ts # 记忆集成
│   ├── utils/                   # 工具类
│   │   └── logger.ts            # 日志系统
│   ├── api/                     # API 路由
│   │   ├── chat.ts
│   │   ├── config.ts
│   │   ├── agents.ts
│   │   ├── tasks.ts
│   │   ├── memory.ts
│   │   ├── skills.ts
│   │   ├── mcp.ts
│   │   └── cot.ts
│   ├── websocket/               # WebSocket 服务
│   ├── agent.ts                 # Agent 类
│   ├── server.ts                # 服务器入口
│   └── types/                   # 类型定义
├── web/                         # 前端静态文件
│   ├── config/                  # 配置文件
│   │   ├── config.json
│   │   ├── mcp.json
│   │   └── system_prompt.md
│   └── dist/                    # Vue 构建输出
├── logs/                        # 日志目录
└── package.json
```

### Vue 前端
```
vue/
└── src/
    ├── components/
    │   ├── ChatMessage.vue
    │   ├── ModelSelector.vue
    │   └── settings/              # 设置面板组件
    │       ├── SettingsPanel.vue
    │       ├── OverviewCanvas.vue
    │       ├── UserSettings.vue
    │       ├── ModelSettings.vue
    │       ├── AgentSettings.vue
    │       ├── SessionSettings.vue
    │       ├── SkillSettings.vue
    │       ├── MCPSettings.vue
    │       ├── LobbySettings.vue
    │       ├── LogSettings.vue
    │       ├── ScheduledTaskSettings.vue
    │       └── SystemSettings.vue
    ├── views/
    │   └── ChatView.vue
    ├── stores/
    │   ├── chat.ts
    │   └── config.ts
    └── types/
        └── index.ts
```

---

## 已完成功能

### Phase 1: 任务队列与 Agent 管理 ✅
- AgentManager 管理类（Agent 池、状态管理）
- Task 任务类（优先级队列）
- TaskQueue 任务队列类
- ConfigManager 配置管理器

### Phase 2: 思维链（CoT）系统 ✅
- CoT 引擎（显式推理、自我修正）
- ReAct 引擎（Thought -> Action -> Observation）
- Step 迭代器（步骤执行流程）
- Step 分支管理（多分支探索）
- CoT 与记忆集成

### Phase 3: 记忆系统 ✅
- 短期记忆（窗口机制、内存存储）
- 长期记忆（SQLite 存储、向量索引接口）
- 时序 Graph RAG（知识图谱、时序检索）
- 记忆管理器（统一接口、自动流转）

### Phase 4: 日志系统 ✅
- 日志级别（debug, info, warn, error）
- 日志文件（按日期命名）
- 日志轮转（保留 30 天、自动清理）

### Phase 5: 设置面板（Vue 前端） ✅
- 左右布局（左侧菜单 + 右侧内容）
- 12 个设置模块（概览、用户、模型、Agent、会话、技能、MCP、大厅、日志、定时任务、系统）

### Phase 6: API 与 WebSocket ✅
- REST API（配置、Agent、任务、记忆、技能、MCP、CoT）
- WebSocket 服务（实时状态推送）

### Phase 7: 目录结构整理 ✅
- 配置路径统一为 `server/web/config/`
- Vue 构建输出到 `server/web/dist/`

---

## 配置说明

### config.json 结构
```json
{
  "version": 1,
  "user": {
    "name": "用户",
    "language": "zh-CN"
  },
  "models": {
    "minimax": {
      "apiKey": "your-api-key",
      "apiBase": "https://api.minimaxi.com/anthropic",
      "model": "MiniMax-M2.5",
      "protocol": "anthropic"
    }
  },
  "defaultModel": "minimax",
  "agents": [
    {
      "id": "default-agent",
      "name": "默认助手",
      "model": "minimax",
      "systemPrompt": "你是一个 helpful 的 AI 助手..."
    }
  ]
}
```

---

## API 汇总

### REST API
| 方法 | 路径 | 描述 |
|------|------|------|
| GET/PUT | /api/config | 获取/更新配置 |
| GET/POST/PUT/DELETE | /api/agents | Agent 管理 |
| GET/POST | /api/tasks | 任务管理 |
| GET/POST | /api/memory | 记忆管理 |
| GET/PUT | /api/skills | 技能管理 |
| GET/POST/PUT/DELETE | /api/mcp | MCP 管理 |
| GET/POST | /api/cot | CoT 管理 |

### WebSocket 事件
- `agent:status` - Agent 状态更新
- `task:progress` - 任务进度更新
- `cot:step` - CoT 步骤更新
- `log:new` - 新日志条目
- `memory:short-term` - 短期记忆更新

---

## 快速开始

### 1. 安装依赖
```bash
cd server && npm install
cd ../vue && npm install
```

### 2. 配置
在 `server/web/config/` 目录创建 `config.json`（参考上方结构）

### 3. 构建并启动
```bash
# 构建前端
cd vue && npm run build

# 启动后端
cd ../server && npm start
```

访问 http://localhost:3000

---

## 待实现功能

- [ ] Canvas 动画头像
- [ ] 长期记忆向量索引
- [ ] 多语言支持（中/英）
- [ ] 大厅模块
- [ ] 日志查看模块
- [ ] 定时任务模块

---

**版本**：v2.0  
**最后更新**：2026-03-17