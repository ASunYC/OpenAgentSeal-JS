/**
 * Volcano (火山引擎) API 测试文件
 * 用于验证与 Volcano API 的通信是否正常
 */

import { Agent } from '../src/index';

async function testVolcanoAPI() {
  console.log('=== Volcano (火山引擎) API 测试 ===\n');

  // 从 models.json 获取的配置
  const apiKey = '';

  // 创建 Agent 配置
  // Volcano 使用 OpenAI-compatible API
  const config = {
    provider: 'openai' as const,  // Volcano 使用 OpenAI 兼容协议
    apiKey: apiKey,
    apiBase: 'https://ark.cn-beijing.volces.com/api/coding/v3',  // Volcano API 地址
    model: 'kimi-k2.5'  // 模型名称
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
testVolcanoAPI();
