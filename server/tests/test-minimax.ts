/**
 * MiniMax API 测试文件
 * 用于验证与 MiniMax API 的通信是否正常
 */

import { Agent } from '../src/index';
import * as fs from 'fs';
import * as path from 'path';

async function testMiniMaxAPI() {
  console.log('=== MiniMax API 测试 ===\n');

  // 尝试从 config.json 读取 API Key
  let apiKey = process.env.MINIMAX_API_KEY || '';

  if (!apiKey) {
    try {
      const configPath = path.join(__dirname, 'vue', 'public', 'config.json');
      const configContent = fs.readFileSync(configPath, 'utf-8');
      const config = JSON.parse(configContent);
      apiKey = config.models?.minimax?.apiKey || '';
      if (apiKey) {
        console.log('从 config.json 读取到 API Key\n');
      }
    } catch (e) {
      // 忽略读取错误
    }
  }

  if (!apiKey) {
    console.error('错误: 未设置 MINIMAX_API_KEY 环境变量，且 config.json 中也没有配置');
    console.log('请设置环境变量: export MINIMAX_API_KEY=your_api_key');
    console.log('或在 vue/public/config.json 中配置 minimax.apiKey');
    process.exit(1);
  }

  // 创建 Agent 配置
  // MiniMax 使用 Anthropic-compatible API
  const config = {
    provider: 'minimax' as const,  // MiniMax 使用 Anthropic 兼容协议
    apiKey: apiKey,
    apiBase: 'https://api.minimaxi.com/anthropic',  // MiniMax API 地址
    model: 'MiniMax-M2.5'  // 模型名称
  };

  console.log('配置信息:');
  console.log(`  API Base: ${config.apiBase}`);
  console.log(`  Model: ${config.model}`);
  console.log(`  API Key: ${apiKey.substring(0, 10)}...\n`);

  try {
    // 创建 Agent 实例
    const agent = new Agent(config);
    console.log('✓ Agent 创建成功\n');

    // 测试简单对话
    const testMessage = '你好，请用一句话介绍你自己。';
    console.log(`发送消息: "${testMessage}"\n`);

    // 使用 streamChat 进行测试
    const stream = agent.streamChat(testMessage);

    console.log('接收响应:');
    let fullResponse = '';

    for await (const chunk of stream) {
      if (chunk.type === 'content') {
        process.stdout.write(chunk.content);
        fullResponse += chunk.content;
      } else if (chunk.type === 'thinking') {
        console.log('\n[思考]:', chunk.content);
      }
    }

    console.log('\n\n=== 测试完成 ===');
    console.log('完整响应:', fullResponse);

  } catch (error) {
    console.error('\n✗ 测试失败:', error);
    process.exit(1);
  }
}

// 运行测试
testMiniMaxAPI();
