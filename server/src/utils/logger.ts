/**
 * Logger - 结构化日志系统
 * 支持日志级别、文件轮转、自动清理
 */

import * as fs from 'fs';
import * as path from 'path';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  module: string;
  message: string;
  data?: any;
}

export interface LoggerConfig {
  logDir: string;
  maxDays: number;
  level: LogLevel;
  consoleOutput: boolean;
}

export class Logger {
  private config: LoggerConfig;
  private currentFile: string | null = null;
  private currentDate: string = '';

  private static instance: Logger;

  static getInstance(config?: Partial<LoggerConfig>): Logger {
    if (!Logger.instance) {
      Logger.instance = new Logger(config);
    }
    return Logger.instance;
  }

  constructor(config?: Partial<LoggerConfig>) {
    this.config = {
      logDir: config?.logDir || path.join(process.cwd(), 'logs'),
      maxDays: config?.maxDays || 30,
      level: config?.level || 'info',
      consoleOutput: config?.consoleOutput !== false,
    };

    // 确保日志目录存在
    this.ensureLogDir();
    
    // 初始化当前日志文件
    this.updateCurrentFile();
    
    // 启动定时清理任务
    this.startCleanupTask();
  }

  /**
   * 确保日志目录存在
   */
  private ensureLogDir(): void {
    if (!fs.existsSync(this.config.logDir)) {
      fs.mkdirSync(this.config.logDir, { recursive: true });
    }
  }

  /**
   * 更新当前日志文件（按天切换）
   */
  private updateCurrentFile(): void {
    const today = new Date().toISOString().split('T')[0];
    
    if (this.currentDate !== today) {
      this.currentDate = today;
      this.currentFile = path.join(this.config.logDir, `${today}.log`);
    }
  }

  /**
   * 启动定时清理任务（每天执行一次）
   */
  private startCleanupTask(): void {
    // 立即执行一次清理
    this.cleanup();
    
    // 计算到下一个午夜的时间
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    const msUntilMidnight = tomorrow.getTime() - now.getTime();
    
    // 设置定时器在午夜执行
    setTimeout(() => {
      this.cleanup();
      // 之后每24小时执行一次
      setInterval(() => this.cleanup(), 24 * 60 * 60 * 1000);
    }, msUntilMidnight);
  }

  /**
   * 清理过期日志文件
   */
  private cleanup(): void {
    try {
      const files = fs.readdirSync(this.config.logDir);
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - this.config.maxDays);
      
      let deletedCount = 0;
      
      for (const file of files) {
        if (!file.endsWith('.log')) continue;
        
        const filePath = path.join(this.config.logDir, file);
        const stats = fs.statSync(filePath);
        
        if (stats.mtime < cutoffDate) {
          fs.unlinkSync(filePath);
          deletedCount++;
        }
      }
      
      if (deletedCount > 0) {
        this.info('Logger', `Cleaned up ${deletedCount} old log files`);
      }
    } catch (error) {
      console.error('[Logger] Failed to cleanup logs:', error);
    }
  }

  /**
   * 检查日志级别是否应该记录
   */
  private shouldLog(level: LogLevel): boolean {
    const levels: LogLevel[] = ['debug', 'info', 'warn', 'error'];
    const configLevelIndex = levels.indexOf(this.config.level);
    const currentLevelIndex = levels.indexOf(level);
    return currentLevelIndex >= configLevelIndex;
  }

  /**
   * 写入日志
   */
  private write(entry: LogEntry): void {
    // 更新当前文件（按天切换）
    this.updateCurrentFile();
    
    const logLine = JSON.stringify(entry) + '\n';
    
    // 写入文件
    if (this.currentFile) {
      fs.appendFileSync(this.currentFile, logLine);
    }
    
    // 控制台输出
    if (this.config.consoleOutput) {
      const timestamp = new Date(entry.timestamp).toLocaleTimeString();
      const levelColor = this.getLevelColor(entry.level);
      console.log(
        `[${timestamp}] ${levelColor}[${entry.level.toUpperCase()}]${'\x1b[0m'} [${entry.module}] ${entry.message}`,
        entry.data ? entry.data : ''
      );
    }
  }

  /**
   * 获取日志级别颜色
   */
  private getLevelColor(level: LogLevel): string {
    switch (level) {
      case 'debug': return '\x1b[36m'; // Cyan
      case 'info': return '\x1b[32m';  // Green
      case 'warn': return '\x1b[33m';  // Yellow
      case 'error': return '\x1b[31m'; // Red
      default: return '\x1b[0m';
    }
  }

  /**
   * 记录调试日志
   */
  debug(module: string, message: string, data?: any): void {
    if (!this.shouldLog('debug')) return;
    
    this.write({
      timestamp: new Date().toISOString(),
      level: 'debug',
      module,
      message,
      data,
    });
  }

  /**
   * 记录信息日志
   */
  info(module: string, message: string, data?: any): void {
    if (!this.shouldLog('info')) return;
    
    this.write({
      timestamp: new Date().toISOString(),
      level: 'info',
      module,
      message,
      data,
    });
  }

  /**
   * 记录警告日志
   */
  warn(module: string, message: string, data?: any): void {
    if (!this.shouldLog('warn')) return;
    
    this.write({
      timestamp: new Date().toISOString(),
      level: 'warn',
      module,
      message,
      data,
    });
  }

  /**
   * 记录错误日志
   */
  error(module: string, message: string, error?: Error | any): void {
    if (!this.shouldLog('error')) return;
    
    this.write({
      timestamp: new Date().toISOString(),
      level: 'error',
      module,
      message,
      data: error instanceof Error 
        ? { message: error.message, stack: error.stack }
        : error,
    });
  }

  /**
   * 获取最近的日志文件列表
   */
  getLogFiles(): string[] {
    try {
      const files = fs.readdirSync(this.config.logDir);
      return files
        .filter(f => f.endsWith('.log'))
        .sort()
        .reverse();
    } catch (error) {
      return [];
    }
  }

  /**
   * 读取指定日期的日志
   */
  readLog(date: string): LogEntry[] {
    try {
      const filePath = path.join(this.config.logDir, `${date}.log`);
      if (!fs.existsSync(filePath)) {
        return [];
      }
      
      const content = fs.readFileSync(filePath, 'utf-8');
      return content
        .split('\n')
        .filter(line => line.trim())
        .map(line => JSON.parse(line));
    } catch (error) {
      return [];
    }
  }
}

// 导出默认实例
export const logger = Logger.getInstance();
