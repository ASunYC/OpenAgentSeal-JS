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

<p align="center">A TypeScript-based AI Agent framework providing complete Agent execution loop, tool system, memory system, and LLM integration.</p>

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
  <a href="#features">Features</a> •
  <a href="#quick-start">Quick Start</a> •
  <a href="#development-guide">Development Guide</a> •
  <a href="#architecture">Architecture</a> •
  <a href="#api-reference">API Reference</a>
</p>

---

## Features

### Core Features

- ✅ **Agent Execution Loop** - Support for multi-turn conversations and tool calling
- ✅ **Multi-LLM Support** - Support for Anthropic, OpenAI, MiniMax, Volcano Engine, and more
- ✅ **Streaming Response** - SSE streaming output with real-time AI responses
- ✅ **Tool System** - File operations, command execution, note taking, MCP tools
- ✅ **Chain of Thought (CoT)** - ReAct mode with step-by-step reasoning
- ✅ **Memory System** - Short-term memory + Long-term memory + Temporal Graph RAG
- ✅ **Task Queue** - Priority scheduling and concurrency control
- ✅ **Logging System** - Tiered logging with automatic rotation

### Vue Frontend

- ✅ **Streaming Chat** - Real-time AI response display
- ✅ **Model Switching** - Support for multiple model configurations
- ✅ **Thinking Process** - Display CoT reasoning steps
- ✅ **Settings Panel** - User/Model/Agent/MCP/Skill configuration
- ✅ **Overview Canvas** - Agent status visualization

---

## Quick Start

### 1. Install Dependencies

```bash
# Clone the project
git clone https://github.com/ASunYC/OpenAgentSeal-JS.git
cd OpenAgentSeal-JS

# Install backend dependencies
cd server
npm install

# Install frontend dependencies
cd ../vue
npm install
```

### 2. Configuration

- Copy the contents from config-example directory to `vue/public/config/`:

- Core file: config.json, records all system configuration items
```json
{
  "version": 1,
  "user": {
    "name": "User",
    "language": "en-US"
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
      "name": "Default Assistant",
      "model": "minimax",
      "systemPrompt": "You are a helpful AI assistant..."
    }
  ]
}
```

### 3. Build and Start

```bash
# Build frontend
cd vue
npm run build

# Start backend
cd ../server
npm start
```

Visit http://localhost:3000

---

## Development Guide

### Project Structure

```
OpenAgentSeal-JS/
├── server/                 # Node.js backend service
│   ├── src/
│   │   ├── core/          # Core modules
│   │   │   ├── agent-manager.ts    # Agent manager
│   │   │   ├── task.ts             # Task definitions
│   │   │   └── task-queue.ts       # Task queue
│   │   ├── memory/        # Memory system
│   │   │   ├── short-term-memory.ts
│   │   │   ├── long-term-memory.ts
│   │   │   └── memory-manager.ts
│   │   ├── cot/           # Chain of Thought system
│   │   │   ├── cot-engine.ts
│   │   │   ├── react-engine.ts
│   │   │   └── step-iterator.ts
│   │   ├── api/           # API routes
│   │   │   ├── chat.ts
│   │   │   ├── agents.ts
│   │   │   ├── tasks.ts
│   │   │   └── memory.ts
│   │   ├── tools/         # Tool system
│   │   │   ├── file-tools.ts
│   │   │   ├── bash-tool.ts
│   │   │   └── mcp-loader.ts
│   │   ├── llm/           # LLM clients
│   │   │   ├── anthropic-client.ts
│   │   │   ├── openai-client.ts
│   │   │   └── llm-wrapper.ts
│   │   ├── utils/
│   │   │   └── logger.ts  # Logging system
│   │   ├── agent.ts       # Agent main class
│   │   └── server.ts      # Server entry
│   ├── web/               # Frontend static files
│   └── logs/              # Log directory
├── vue/                    # Vue 3 frontend
│   ├── src/
│   │   ├── components/    # Components
│   │   ├── views/         # Pages
│   │   ├── stores/        # Pinia state management
│   │   └── router/        # Route configuration
│   └── dist/              # Build output
└── README.md
```

### Development Mode

```bash
# Start backend dev server
cd server
npm run dev

# Start frontend dev server
cd vue
npm run dev
```

### Adding New Tools

```typescript
import { Tool, ToolResult } from './base';

export class MyTool extends Tool {
  name = 'my_tool';
  description = 'My custom tool';
  parameters = {
    type: 'object',
    properties: {
      input: { type: 'string' }
    },
    required: ['input']
  };

  async execute(args: { input: string }): Promise<ToolResult> {
    return { success: true, content: `Result: ${args.input}` };
  }
}
```

---

## Architecture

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

## API Reference

### Using Agent

```typescript
import { Agent } from 'open-agent-seal';

const agent = new Agent({
  model: 'claude-3-sonnet-20240229',
  apiKey: 'your-api-key',
  tools: ['file', 'bash', 'note']
});

// Regular chat
const response = await agent.chat('Hello');

// Streaming chat
for await (const chunk of agent.streamChat('Hello')) {
  console.log(chunk);
}
```

### Configuration

#### Model Configuration

| Field | Type | Description |
|-------|------|-------------|
| apiKey | string | LLM API key |
| apiBase | string | API base URL |
| model | string | Model name |
| protocol | string | Protocol type (openai/anthropic) |

#### Agent Configuration

| Field | Type | Description |
|-------|------|-------------|
| id | string | Agent unique identifier |
| name | string | Display name |
| model | string | Model ID to use |
| systemPrompt | string | System prompt |

---

## Supported LLM Providers

- [x] Anthropic Claude
- [x] OpenAI
- [x] MiniMax
- [x] Volcano Engine

---

## Contact & Collaboration

Welcome to join our community and discuss with us!

- 📧 **Email**: [452212601@qq.com](mailto:452212601@qq.com)
- 💬 **QQ**: 452212601

## License

MIT License

---

<p align="center">
  Made with ❤️ by OpenAgentSeal Team
</p>
