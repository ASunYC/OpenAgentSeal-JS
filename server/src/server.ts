import Koa from 'koa';
import bodyParser from 'koa-bodyparser';
import cors from '@koa/cors';
import serve from 'koa-static';
import path from 'path';
import http from 'http';
import { chatRoutes } from './api/chat';
import configRoutes from './api/config';
import agentsRoutes from './api/agents';
import tasksRoutes from './api/tasks';
import memoryRoutes from './api/memory';
import skillsRoutes from './api/skills';
import mcpRoutes from './api/mcp';
import cotRoutes from './api/cot';
import { logger } from './utils/logger';
import { wsManager, setupAgentEventListeners, setupMemoryEventListeners } from './websocket';

const app = new Koa();
const PORT = process.env.PORT || 3000;

// 中间件
app.use(cors());
app.use(bodyParser());

// 静态文件服务
app.use(serve(path.join(__dirname, '../web')));

// 路由
app.use(chatRoutes.routes());
app.use(chatRoutes.allowedMethods());

// 新增API路由
app.use(configRoutes.routes());
app.use(configRoutes.allowedMethods());

app.use(agentsRoutes.routes());
app.use(agentsRoutes.allowedMethods());

app.use(tasksRoutes.routes());
app.use(tasksRoutes.allowedMethods());

app.use(memoryRoutes.routes());
app.use(memoryRoutes.allowedMethods());

app.use(skillsRoutes.routes());
app.use(skillsRoutes.allowedMethods());

app.use(mcpRoutes.routes());
app.use(mcpRoutes.allowedMethods());

app.use(cotRoutes.routes());
app.use(cotRoutes.allowedMethods());

// 创建HTTP服务器
const server = http.createServer(app.callback());

// 初始化WebSocket服务器
wsManager.initialize(server);

// 设置事件监听
setupAgentEventListeners();
setupMemoryEventListeners();

// 启动服务器
server.listen(PORT, () => {
  logger.info('Server', `Koa server running on http://localhost:${PORT}`);
  console.log(`[Server] Koa server running on http://localhost:${PORT}`);
  console.log(`[WebSocket] WebSocket server running on ws://localhost:${PORT}`);
});

export default app;
