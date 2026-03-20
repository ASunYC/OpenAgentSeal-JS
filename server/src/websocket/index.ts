/**
 * WebSocket Server - 实时通信服务
 * 支持实时推送Agent状态、任务进度、CoT步骤、日志等
 */

import { WebSocketServer, WebSocket, RawData } from 'ws';
import { Server, IncomingMessage } from 'http';
import { logger } from '../utils/logger';
import { agentManager } from '../core/agent-manager';
import { memoryManager } from '../memory';

// WebSocket事件类型
export interface WebSocketEvents {
  // Agent相关
  'agent:status': { agentId: string; status: string; currentTask?: string };
  'agent:position': { agentId: string; x: number; y: number };
  'agent:created': { agentId: string; name: string };
  'agent:deleted': { agentId: string };
  
  // 任务相关
  'task:progress': { taskId: string; progress: number; status: string };
  'task:complete': { taskId: string; result?: any; error?: string };
  'task:created': { taskId: string; agentId: string; type: string };
  
  // CoT相关
  'cot:step': { taskId: string; step: any };
  'cot:complete': { taskId: string; conclusion: string };
  
  // 日志相关
  'log:new': { timestamp: string; level: string; module: string; message: string };
  
  // 记忆相关
  'memory:short-term': { agentId: string; item: any };
  'memory:long-term': { item: any };
}

// 客户端连接管理
class WebSocketManager {
  private wss: WebSocketServer | null = null;
  private clients: Map<string, WebSocket> = new Map();
  private clientSubscriptions: Map<string, Set<string>> = new Map();

  /**
   * 初始化WebSocket服务器
   */
  initialize(server: Server): void {
    this.wss = new WebSocketServer({ server });
    
    this.wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
      const clientId = this.generateClientId();
      this.clients.set(clientId, ws);
      this.clientSubscriptions.set(clientId, new Set());
      
      logger.info('WebSocket', `Client ${clientId} connected from ${req.socket.remoteAddress || 'unknown'}`);
      
      // 发送欢迎消息
      this.sendToClient(clientId, 'connection', {
        status: 'connected',
        clientId,
        timestamp: new Date().toISOString()
      });
      
      // 处理消息
      ws.on('message', (data: Buffer) => {
        try {
          const message = JSON.parse(data.toString());
          this.handleMessage(clientId, message);
        } catch (error) {
          logger.error('WebSocket', 'Failed to parse message', error as Error);
        }
      });
      
      // 处理断开连接
      ws.on('close', () => {
        logger.info('WebSocket', `Client ${clientId} disconnected`);
        this.clients.delete(clientId);
        this.clientSubscriptions.delete(clientId);
      });
      
      // 处理错误
      ws.on('error', (error: Error) => {
        logger.error('WebSocket', `Client ${clientId} error`, error);
      });
    });
    
    logger.info('WebSocket', 'WebSocket server initialized');
  }
  
  /**
   * 生成客户端ID
   */
  private generateClientId(): string {
    return `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
  
  /**
   * 处理客户端消息
   */
  private handleMessage(clientId: string, message: any): void {
    const { type, payload } = message;
    
    switch (type) {
      case 'subscribe':
        this.handleSubscribe(clientId, payload);
        break;
      case 'unsubscribe':
        this.handleUnsubscribe(clientId, payload);
        break;
      case 'ping':
        this.sendToClient(clientId, 'pong', { timestamp: new Date().toISOString() });
        break;
      default:
        logger.warn('WebSocket', `Unknown message type: ${type}`);
    }
  }
  
  /**
   * 处理订阅请求
   */
  private handleSubscribe(clientId: string, payload: { events: string[] }): void {
    const subscriptions = this.clientSubscriptions.get(clientId);
    if (subscriptions) {
      payload.events.forEach(event => subscriptions.add(event));
      logger.debug('WebSocket', `Client ${clientId} subscribed to: ${payload.events.join(', ')}`);
    }
  }
  
  /**
   * 处理取消订阅请求
   */
  private handleUnsubscribe(clientId: string, payload: { events: string[] }): void {
    const subscriptions = this.clientSubscriptions.get(clientId);
    if (subscriptions) {
      payload.events.forEach(event => subscriptions.delete(event));
      logger.debug('WebSocket', `Client ${clientId} unsubscribed from: ${payload.events.join(', ')}`);
    }
  }
  
  /**
   * 发送消息给指定客户端
   */
  sendToClient(clientId: string, event: string, data: any): void {
    const ws = this.clients.get(clientId);
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ event, data, timestamp: new Date().toISOString() }));
    }
  }
  
  /**
   * 广播消息给所有订阅了该事件的客户端
   */
  broadcast(event: string, data: any): void {
    const message = JSON.stringify({ event, data, timestamp: new Date().toISOString() });
    
    for (const [clientId, ws] of this.clients.entries()) {
      const subscriptions = this.clientSubscriptions.get(clientId);
      if (ws.readyState === WebSocket.OPEN && subscriptions?.has(event)) {
        ws.send(message);
      }
    }
  }
  
  /**
   * 广播消息给所有客户端（无论是否订阅）
   */
  broadcastAll(event: string, data: any): void {
    const message = JSON.stringify({ event, data, timestamp: new Date().toISOString() });
    
    for (const ws of this.clients.values()) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(message);
      }
    }
  }
  
  /**
   * 获取连接数
   */
  getConnectionCount(): number {
    return this.clients.size;
  }
  
  /**
   * 关闭WebSocket服务器
   */
  close(): void {
    if (this.wss) {
      this.wss.close();
      logger.info('WebSocket', 'WebSocket server closed');
    }
  }
}

// 导出单例
export const wsManager = new WebSocketManager();

// ==================== 事件发射器集成 ====================

/**
 * 设置AgentManager事件监听
 */
export function setupAgentEventListeners(): void {
  // 监听Agent状态变化
  agentManager.on('agent:status', (data) => {
    wsManager.broadcast('agent:status', data);
  });
  
  // 监听Agent位置变化
  agentManager.on('agent:position', (data) => {
    wsManager.broadcast('agent:position', data);
  });
  
  // 监听Agent创建
  agentManager.on('agent:created', (data) => {
    wsManager.broadcast('agent:created', data);
  });
  
  // 监听Agent删除
  agentManager.on('agent:deleted', (data) => {
    wsManager.broadcast('agent:deleted', data);
  });
}

/**
 * 设置MemoryManager事件监听
 */
export function setupMemoryEventListeners(): void {
  // 监听短期记忆添加
  memoryManager.on('short-term:added', (data) => {
    wsManager.broadcast('memory:short-term', data);
  });
  
  // 监听长期记忆存储
  memoryManager.on('long-term:stored', (data) => {
    wsManager.broadcast('memory:long-term', data);
  });
}

/**
 * 发送任务进度更新
 */
export function emitTaskProgress(taskId: string, progress: number, status: string): void {
  wsManager.broadcast('task:progress', { taskId, progress, status });
}

/**
 * 发送任务完成事件
 */
export function emitTaskComplete(taskId: string, result?: any, error?: string): void {
  wsManager.broadcast('task:complete', { taskId, result, error });
}

/**
 * 发送CoT步骤更新
 */
export function emitCoTStep(taskId: string, step: any): void {
  wsManager.broadcast('cot:step', { taskId, step });
}

/**
 * 发送CoT完成事件
 */
export function emitCoTComplete(taskId: string, conclusion: string): void {
  wsManager.broadcast('cot:complete', { taskId, conclusion });
}

/**
 * 发送日志事件
 */
export function emitLog(level: string, module: string, message: string): void {
  wsManager.broadcast('log:new', {
    timestamp: new Date().toISOString(),
    level,
    module,
    message
  });
}
