<picture>
  <source
    width="100%"
    srcset="./docs/images/banner.avif"
    media="(prefers-color-scheme: dark)"
  />
  <source
    width="100%"
    srcset="./docs/images/banner.avif"
    media="(prefers-color-scheme: light), (prefers-color-scheme: no-preference)"
  />
  <img width="250" src="./docs/images/banner.avif" />
</picture>

<h1 align="center">🦭 OpenAgentSeal</h1>

<p align="center">一个基于 TypeScript 的 AI Agent 框架，提供完整的 Agent 执行循环、工具系统、记忆系统和 LLM 集成。</p>

<p align="center">
  <a href="https://github.com/ASunYC/OpenAgentSeal-JS/blob/main/LICENSE">
    <img src="https://img.shields.io/github/license/ASunYC/OpenAgentSeal-JS.svg?style=flat&colorA=080f12&colorB=1fa669" alt="License">
  </a>
  <a href="https://github.com/ASunYC/OpenAgentSeal-JS">
    <img src="https://img.shields.io/github/stars/ASunYC/OpenAgentSeal-JS?style=flat&colorA=080f12&colorB=1fa669" alt="Stars">
  </a>
  <a href="https://github.com/ASunYC/OpenAgentSeal-JS/issues">
    <img src="https://img.shields.io/github/issues/ASunYC/OpenAgentSeal-JS?style=flat&colorA=080f12&colorB=1fa669" alt="Issues">
  </a>
</p>

<p align="center">
  <a href="#功能特性">功能特性</a> •
  <a href="#快速开始">快速开始</a> •
  <a href="#开发指南">开发指南</a> •
  <a href="#架构设计">架构设计</a> •
  <a href="#api-参考">API 参考</a>
</p>

---

## 功能特性

### 核心功能

- ✅ **Agent 执行循环** - 支持多轮对话和工具调用
- ✅ **多 LLM 支持** - 支持 Anthropic、OpenAI、MiniMax、火山引擎等
- ✅ **流式响应** - SSE 流式输出，实时显示 AI 回复
- ✅ **工具系统** - 文件操作、命令执行、笔记记录、MCP 工具
- ✅ **思维链 (CoT)** - ReAct 模式，逐步推理，展示思考过程
- ✅ **记忆系统** - 短期记忆 + 长期记忆 + 时序图 RAG
- ✅ **任务队列** - 优先级调度，并发控制
- ✅ **日志系统** - 分级日志，自动轮转

### Vue 前端

- ✅ **流式对话** - 实时显示 AI 回复
- ✅ **模型切换** - 支持多模型配置和切换
- ✅ **思考过程** - 展示 CoT 推理步骤
- ✅ **设置面板** - 用户/模型/Agent/MCP/技能配置
- ✅ **概览画布** - Agent 状态可视化

---

## 快速开始

### 1. 安装依赖

```bash
# 克隆项目
git clone https://github.com/ASunYC/OpenAgentSeal-JS.git
cd OpenAgentSeal-JS

# 安装后端依赖
cd server
npm install

# 安装前端依赖
cd ../vue
npm install
```

### 2. 配置

- 将config-example目录的内容复制到 `vue/public/config/` 目录下：

- 核心文件：config.json，记录当前系统的所有配置项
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

### 3. 构建并启动

```bash
# 构建前端
cd vue
npm run build

# 启动后端
cd ../server
npm start
```

访问 http://localhost:3000

---

## 开发指南

### 项目结构

```
OpenAgentSeal-JS/
├── server/                 # Node.js 后端服务
│   ├── src/
│   │   ├── core/          # 核心模块
│   │   │   ├── agent-manager.ts    # Agent 管理器
│   │   │   ├── task.ts             # 任务定义
│   │   │   └── task-queue.ts       # 任务队列
│   │   ├── memory/        # 记忆系统
│   │   │   ├── short-term-memory.ts
│   │   │   ├── long-term-memory.ts
│   │   │   └── memory-manager.ts
│   │   ├── cot/           # 思维链系统
│   │   │   ├── cot-engine.ts
│   │   │   ├── react-engine.ts
│   │   │   └── step-iterator.ts
│   │   ├── api/           # API 路由
│   │   │   ├── chat.ts
│   │   │   ├── agents.ts
│   │   │   ├── tasks.ts
│   │   │   └── memory.ts
│   │   ├── tools/         # 工具系统
│   │   │   ├── file-tools.ts
│   │   │   ├── bash-tool.ts
│   │   │   └── mcp-loader.ts
│   │   ├── llm/           # LLM 客户端
│   │   │   ├── anthropic-client.ts
│   │   │   ├── openai-client.ts
│   │   │   └── llm-wrapper.ts
│   │   ├── utils/
│   │   │   └── logger.ts  # 日志系统
│   │   ├── agent.ts       # Agent 主类
│   │   └── server.ts      # 服务器入口
│   ├── web/               # 前端静态文件
│   └── logs/              # 日志目录
├── vue/                    # Vue 3 前端
│   ├── src/
│   │   ├── components/    # 组件
│   │   ├── views/         # 页面
│   │   ├── stores/        # Pinia 状态管理
│   │   └── router/        # 路由配置
│   └── dist/              # 构建输出
└── README.md
```

### 开发模式

```bash
# 启动后端开发服务器
cd server
npm run dev

# 启动前端开发服务器
cd vue
npm run dev
```

### 添加新工具

```typescript
import { Tool, ToolResult } from './base';

export class MyTool extends Tool {
  name = 'my_tool';
  description = '我的工具';
  parameters = {
    type: 'object',
    properties: {
      input: { type: 'string' }
    },
    required: ['input']
  };

  async execute(args: { input: string }): Promise<ToolResult> {
    return { success: true, content: `结果：${args.input}` };
  }
}
```

---

## 架构设计

```
┌─────────────────────────────────────────┐
│            Vue Frontend                  │
│  ┌─────────┐  ┌──────────────────────┐  │
│  │ChatView │  │   SettingsPanel      │  │
│  └─────────┘  └──────────────────────┘  │
└─────────────────┬───────────────────────┘
                  │ WebSocket/HTTP
┌─────────────────▼───────────────────────┐
│           Koa Server                    │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐ │
│  │  Agent  │  │  Task   │  │ Memory  │ │
│  │ Manager │  │  Queue  │  │ System  │ │
│  └─────────┘  └─────────┘  └─────────┘ │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐ │
│  │   CoT   │  │  Tools  │  │ Logger  │ │
│  │ Engine  │  │ System  │  │         │ │
│  └─────────┘  └─────────┘  └─────────┘ │
└─────────────────────────────────────────┘
```

---

## API 参考

### 使用 Agent

```typescript
import { Agent } from 'open-agent-seal';

const agent = new Agent({
  model: 'claude-3-sonnet-20240229',
  apiKey: 'your-api-key',
  tools: ['file', 'bash', 'note']
});

// 普通对话
const response = await agent.chat('你好');

// 流式对话
for await (const chunk of agent.streamChat('你好')) {
  console.log(chunk);
}
```

### 配置说明

#### 模型配置

| 字段 | 类型 | 说明 |
|------|------|------|
| apiKey | string | LLM API 密钥 |
| apiBase | string | API 基础 URL |
| model | string | 模型名称 |
| protocol | string | 协议类型 (openai/anthropic) |

#### Agent 配置

| 字段 | 类型 | 说明 |
|------|------|------|
| id | string | Agent 唯一标识 |
| name | string | 显示名称 |
| model | string | 使用的模型 ID |
| systemPrompt | string | 系统提示词 |

---

## 支持的 LLM 提供商

- [x] Anthropic Claude
- [x] OpenAI
- [x] MiniMax
- [x] 火山引擎 (Volcano Engine)

---

## 合作交流

欢迎加入我们的社区，一起交流讨论！

- 📧 **邮箱**: [452212601@qq.com](mailto:452212601@qq.com)
- 💬 **QQ**: 452212601

## 许可证

MIT License

---

<p align="center">
  Made with ❤️ by OpenAgentSeal Team
</p>
