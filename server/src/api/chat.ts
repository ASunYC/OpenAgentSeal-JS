import Router from '@koa/router';
import type { Context } from 'koa';
import { Agent } from '../agent';
import * as fs from 'fs';
import * as path from 'path';

// 判断是否为开发环境
const isDev = process.env.NODE_ENV !== 'production';

const router = new Router({ prefix: '/api/chat' });

// 缓存系统提示词
let systemPrompt: string | null = null;

// Agent 实例池 - 按 sessionId 存储
const agentPool: Map<string, Agent> = new Map();

/**
 * 加载系统提示词
 * 开发环境：使用项目根目录下的 server/web/config/
 * 生产环境：使用运行目录下的 web/config/
 */
function loadSystemPrompt(): string {
  if (systemPrompt) {
    return systemPrompt;
  }

  try {
    let promptPath: string;
    
    if (isDev) {
      // 开发环境：__dirname 是 server/src/api/，需要回到项目根目录再进入 server/web/config/
      promptPath = path.join(__dirname, '../../web/config/system_prompt.md');
    } else {
      // 生产环境：使用运行目录下的 web/config/
      promptPath = path.join(process.cwd(), 'web/config/system_prompt.md');
    }
    
    systemPrompt = fs.readFileSync(promptPath, 'utf-8');
    console.log('[Server] System prompt loaded from:', promptPath);
    return systemPrompt;
  } catch (error) {
    console.warn('[Server] Failed to load system prompt:', error);
    return 'You are a helpful AI assistant.';
  }
}

/**
 * 获取或创建 Agent 实例
 */
function getOrCreateAgent(sessionId: string, config: any): Agent {
  let agent = agentPool.get(sessionId);

  if (!agent) {
    console.log(`[Server] Creating new Agent instance for session: ${sessionId}`);
    agent = new Agent(config);
    agentPool.set(sessionId, agent);
  } else {
    console.log(`[Server] Reusing existing Agent instance for session: ${sessionId}`);
    // 检查配置是否变化，如果变化需要重新创建
    const currentConfig = agent.getConfig();
    if (currentConfig.provider !== config.provider ||
        currentConfig.model !== config.model ||
        currentConfig.apiKey !== config.apiKey) {
      console.log(`[Server] Config changed, recreating Agent instance`);
      agent = new Agent(config);
      agentPool.set(sessionId, agent);
    }
  }

  return agent;
}

// 发送消息并流式返回
router.post('/stream', async (ctx: Context) => {
  console.log('[Server] /stream endpoint called');
  const { message, provider, apiKey, apiBase, model, sessionId, useCoT, systemPrompt: clientSystemPrompt } = ctx.request.body as any;

  console.log(`[Server] Request body:`, { 
    message: message?.substring(0, 50), 
    provider, 
    apiBase, 
    model, 
    sessionId, 
    useCoT,
    hasClientSystemPrompt: !!clientSystemPrompt,
    clientSystemPromptLength: clientSystemPrompt?.length,
    clientSystemPrompt: clientSystemPrompt?.substring(0, 100)
  });

  if (!message) {
    console.log('[Server] Error: Message is required');
    ctx.status = 400;
    ctx.body = { error: 'Message is required' };
    return;
  }

  if (!apiKey) {
    console.log('[Server] Error: API key is required');
    ctx.status = 400;
    ctx.body = { error: 'API key is required' };
    return;
  }

  // 生成 sessionId 如果没有提供
  const sid = sessionId || 'default-session';

  try {
    // 加载系统提示词：优先使用前端传递的，否则使用本地文件的
    let sysPrompt: string;
    if (clientSystemPrompt) {
      sysPrompt = clientSystemPrompt;
      console.log('[Server] Using system prompt from client');
    } else {
      sysPrompt = loadSystemPrompt();
      console.log('[Server] System prompt loaded from file');
    }

    // 获取或创建 Agent 实例
    const config = {
      provider,
      apiKey,
      apiBase: apiBase || '',
      model: model || '',
      systemPrompt: sysPrompt,
      useCoT: useCoT || false,  // CoT 模式开关
    };
    
    console.log('\n========== 服务端接收到的配置 ==========')
    console.log('[Server] 最终传给 Agent 的配置:')
    console.log('  - provider:', provider)
    console.log('  - model:', model)
    console.log('  - systemPrompt:', sysPrompt)
    console.log('  - useCoT:', useCoT)
    console.log('========================================\n')
    
    const agent = getOrCreateAgent(sid, config);
    console.log(`[Server] Agent ready for session: ${sid}, useCoT: ${useCoT}`);

    // 设置 SSE 响应头
    ctx.set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    });
    ctx.status = 200;
    console.log('[Server] SSE headers set, starting stream...');

    // 使用 streamChat 获取流式响应
    console.log('[Server] Calling agent.streamChat()...');
    const stream = agent.streamChat(message);
    console.log('[Server] Got stream, iterating...');

    // 发送流式数据
    let chunkCount = 0;
    for await (const chunk of stream) {
      chunkCount++;
      console.log(`[Server] Chunk ${chunkCount}:`, chunk);
      
      // Handle all chunk types: thinking, content, tool_call, tool_result
      const data = `data: ${JSON.stringify(chunk)}\n\n`;
      console.log(`[Server] Sending SSE data:`, data.trim());
      ctx.res.write(data);
    }

    console.log(`[Server] Stream complete, total chunks: ${chunkCount}`);
    // 发送结束标记
    ctx.res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
    ctx.res.end();
    console.log('[Server] SSE connection closed');
  } catch (error: any) {
    console.error('[Server] Chat stream error:', error);
    ctx.res.write(`data: ${JSON.stringify({ type: 'error', error: error.message || 'Chat failed' })}\n\n`);
    ctx.res.end();
  }
});

// 非流式聊天
router.post('/send', async (ctx: Context) => {
  console.log('[Server] /send endpoint called');
  const { message, provider, apiKey, apiBase, model, sessionId } = ctx.request.body as any;

  console.log(`[Server] Request body:`, { message: message?.substring(0, 50), provider, apiBase, model, sessionId });

  if (!message) {
    console.log('[Server] Error: Message is required');
    ctx.status = 400;
    ctx.body = { error: 'Message is required' };
    return;
  }

  if (!apiKey) {
    console.log('[Server] Error: API key is required');
    ctx.status = 400;
    ctx.body = { error: 'API key is required' };
    return;
  }

  // 生成 sessionId 如果没有提供
  const sid = sessionId || 'default-session';

  try {
    // 加载系统提示词
    const sysPrompt = loadSystemPrompt();
    console.log('[Server] System prompt loaded');

    // 获取或创建 Agent 实例
    const config = {
      provider,
      apiKey,
      apiBase: apiBase || '',
      model: model || '',
      systemPrompt: sysPrompt,
    };
    const agent = getOrCreateAgent(sid, config);
    console.log(`[Server] Agent ready for session: ${sid}`);

    // 执行聊天
    console.log('[Server] Calling agent.chat()...');
    const result = await agent.chat(message);
    console.log('[Server] Got result:', result?.substring(0, 100));

    ctx.body = {
      success: true,
      data: result,
    };
  } catch (error: any) {
    console.error('[Server] Chat error:', error);
    ctx.status = 500;
    ctx.body = { error: error.message || 'Chat failed' };
  }
});

// 清除会话历史
router.post('/clear', async (ctx: Context) => {
  console.log('[Server] /clear endpoint called');
  const { sessionId } = ctx.request.body as any;
  const sid = sessionId || 'default-session';

  const agent = agentPool.get(sid);
  if (agent) {
    agent.clearHistory();
    console.log(`[Server] Cleared history for session: ${sid}`);
  }

  ctx.body = {
    success: true,
    message: 'History cleared',
  };
});

// 获取支持的模型列表
router.get('/models', async (ctx: Context) => {
  console.log('[Server] /models endpoint called');
  ctx.body = {
    success: true,
    data: [
      { id: 'minimax', name: 'MiniMax', models: ['MiniMax-M2.5'] },
      { id: 'openai', name: 'OpenAI', models: ['gpt-4', 'gpt-4-turbo', 'gpt-3.5-turbo'] },
      { id: 'anthropic', name: 'Anthropic', models: ['claude-3-sonnet-20240229', 'claude-3-opus-20240229'] },
    ],
  };
});

export const chatRoutes = router;
