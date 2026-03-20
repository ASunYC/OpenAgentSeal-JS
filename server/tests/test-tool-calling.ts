/**
 * Test script for Tool Calling functionality
 * Tests that the agent can correctly call tools (bash, file operations, etc.)
 */

import { Agent } from '../src/agent';
import { BashTool } from '../src/tools/bash-tool';

// Test configuration
const TEST_CONFIG = {
  provider: 'minimax',
  apiKey: process.env.MINIMAX_API_KEY || 'test-key',
  apiBase: 'https://api.minimaxi.com/anthropic',
  model: 'MiniMax-M2.5',
  systemPrompt: 'You are a helpful AI assistant with access to tools. Use tools when needed to complete tasks.',
  useCoT: true,
  workspaceDir: './workspace',
};

async function testToolCalling() {
  console.log('\n========================================');
  console.log('🧪 Test: Tool Calling');
  console.log('========================================\n');

  const agent = new Agent(TEST_CONFIG);

  console.log('[Test] Agent created successfully');
  console.log('[Test] Provider:', agent.getProvider());
  console.log('[Test] Model:', agent.getModel());

  // Get registered tools
  const tools = agent.getTools();
  console.log('\n[Test] Registered tools:');
  tools.forEach(tool => {
    console.log(`  - ${tool.name}: ${tool.description}`);
  });

  // Test 1: Direct tool execution
  console.log('\n[Test] Test 1: Direct bash tool execution');
  const bashTool = new BashTool();
  const result = await bashTool.execute({ command: 'echo "Hello from bash"' });
  console.log('[Test] Bash tool result:', result);

  // Test 2: Agent run with tool-requiring task
  console.log('\n[Test] Test 2: Agent run with "list files" task');
  try {
    const response = await agent.run('列出当前目录下的所有文件');
    console.log('\n[Test] Agent response:');
    console.log('  Final:', response.finalResponse);
    console.log('  Total steps:', response.totalSteps);
    
    if (response.steps.length > 0) {
      response.steps.forEach((step, i) => {
        console.log(`\n  Step ${i + 1}:`);
        if (step.thinking) console.log(`    Thinking: ${step.thinking.substring(0, 100)}...`);
        if (step.toolCalls && step.toolCalls.length > 0) {
          console.log(`    Tool calls: ${step.toolCalls.map(tc => tc.function?.name).join(', ')}`);
        }
        if (step.toolResults && step.toolResults.length > 0) {
          console.log(`    Tool results: ${step.toolResults.map(tr => tr.success ? 'success' : 'error').join(', ')}`);
        }
      });
    }
  } catch (error: any) {
    console.error('[Test] Agent run failed:', error.message);
  }

  console.log('\n[Test] Tool calling test complete');
}

// Run test
testToolCalling().then(() => {
  console.log('\n✅ Test completed');
  process.exit(0);
}).catch(error => {
  console.error('\n❌ Test failed:', error);
  process.exit(1);
});