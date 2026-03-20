/**
 * Test script for Chain of Thought and Step output
 * Tests the CoT engine and Agent step iteration
 */

import { Agent } from '../src/agent';
import { CoTEngine, cotEngine } from '../src/cot/cot-engine';
import { CoTStepType } from '../src/cot/types';
import { createTask } from '../src/core/task';

// Test configuration
const TEST_CONFIG = {
  provider: 'minimax',
  apiKey: process.env.MINIMAX_API_KEY || 'test-key',
  apiBase: 'https://api.minimax.chat/v1',
  model: 'MiniMax-M2.5',
  systemPrompt: 'You are a helpful AI assistant. Think step by step.',
  useCoT: true,
};

async function testAgentSteps() {
  console.log('\n========================================');
  console.log('🧪 Test: Agent Steps and Thinking Output');
  console.log('========================================\n');

  const agent = new Agent(TEST_CONFIG);

  console.log('[Test] Agent created successfully');
  console.log('[Test] Provider:', agent.getProvider());
  console.log('[Test] Model:', agent.getModel());
  console.log('[Test] Config useCoT:', TEST_CONFIG.useCoT);

  // Test streamChat and capture all steps
  console.log('\n[Test] Starting streamChat test...\n');

  const testInput = '请帮我数一下从 1 到 5 有几个数字';
  const stream = agent.streamChat(testInput);

  const receivedChunks: any[] = [];
  
  for await (const chunk of stream) {
    receivedChunks.push(chunk);
    console.log(`[Test] Received chunk:`, JSON.stringify(chunk, null, 2));
  }

  console.log('\n[Test] Stream complete');
  console.log('[Test] Total chunks received:', receivedChunks.length);

  // Analyze chunks by type
  const chunksByType = receivedChunks.reduce((acc, chunk) => {
    acc[chunk.type] = (acc[chunk.type] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  console.log('\n[Test] Chunks by type:', chunksByType);

  // Verify thinking chunks exist
  const thinkingChunks = receivedChunks.filter(c => c.type === 'thinking');
  const contentChunks = receivedChunks.filter(c => c.type === 'content');
  const toolCallChunks = receivedChunks.filter(c => c.type === 'tool_call');
  const toolResultChunks = receivedChunks.filter(c => c.type === 'tool_result');

  console.log('\n[Test] Analysis Results:');
  console.log('  - Thinking chunks:', thinkingChunks.length);
  console.log('  - Content chunks:', contentChunks.length);
  console.log('  - Tool call chunks:', toolCallChunks.length);
  console.log('  - Tool result chunks:', toolResultChunks.length);

  // Verify thinking content
  if (thinkingChunks.length > 0) {
    console.log('\n[Test] ✅ Thinking output is working!');
    console.log('[Test] Thinking content:');
    thinkingChunks.forEach((chunk, i) => {
      console.log(`    [${i + 1}] ${chunk.content?.substring(0, 100)}...`);
    });
  } else {
    console.log('\n[Test] ❌ WARNING: No thinking chunks received!');
  }

  // Verify content
  if (contentChunks.length > 0) {
    console.log('\n[Test] ✅ Content output is working!');
    const fullContent = contentChunks.map(c => c.content).join('');
    console.log('[Test] Full content:', fullContent);
  } else {
    console.log('\n[Test] ❌ WARNING: No content chunks received!');
  }

  return {
    success: thinkingChunks.length > 0 || contentChunks.length > 0,
    chunks: receivedChunks,
    analysis: chunksByType,
  };
}

async function testCoTEngine() {
  console.log('\n========================================');
  console.log('🧪 Test: CoT Engine');
  console.log('========================================\n');

  const engine = new CoTEngine({
    maxSteps: 10,
    enableReflection: true,
    enableBranching: false,
  });

  // Create a test task
  const testTask = createTask({
    type: 'cot',
    payload: { description: 'Test CoT engine' },
    agentId: 'test-agent',
  });

  // Create a chain
  const chain = engine.createChain(testTask, { test: true });
  console.log('[Test] Chain created:', chain.id);

  // Create steps
  engine.createStep(
    chain.id,
    CoTStepType.THOUGHT,
    '这是一个思考步骤',
    '分析问题'
  );
  console.log('[Test] Thought step created');

  engine.createStep(
    chain.id,
    CoTStepType.ACTION,
    '执行某个动作',
    '需要调用工具'
  );
  console.log('[Test] Action step created');

  engine.createStep(
    chain.id,
    CoTStepType.OBSERVATION,
    '观察到结果',
    '工具返回了结果'
  );
  console.log('[Test] Observation step created');

  engine.createStep(
    chain.id,
    CoTStepType.CONCLUSION,
    '得出结论',
    '基于以上分析'
  );
  console.log('[Test] Conclusion step created');

  // Get chain status
  const status = engine.getChainStatus(chain.id);
  console.log('\n[Test] Chain status:');
  console.log('  - Total steps:', status?.steps.length);
  console.log('  - Current step:', status?.currentStep);
  console.log('  - Status:', status?.status);

  // Test visualization
  const visualization = engine.toVisualization(chain.id);
  console.log('\n[Test] Visualization:');
  console.log('  - Steps:', visualization.steps.map(s => `${s.type}: ${s.content}`));

  // Test export
  const markdown = engine.exportChain(chain.id, 'markdown');
  console.log('\n[Test] Markdown export:');
  console.log(markdown);

  return {
    success: true,
    chainId: chain.id,
    steps: status?.steps.length,
  };
}

async function runAllTests() {
  console.log('\n');
  console.log('╔════════════════════════════════════════╗');
  console.log('║   CoT and Steps Test Suite             ║');
  console.log('╚════════════════════════════════════════╝');
  console.log('\n');

  const results = {
    agentSteps: { success: false, error: '' },
    cotEngine: { success: false, error: '' },
  };

  // Test 1: Agent Steps
  try {
    const agentResult = await testAgentSteps();
    results.agentSteps.success = agentResult.success;
  } catch (error: any) {
    console.error('[Test] Agent steps test failed:', error.message);
    results.agentSteps.error = error.message;
  }

  // Test 2: CoT Engine
  try {
    const cotResult = await testCoTEngine();
    results.cotEngine.success = cotResult.success;
  } catch (error: any) {
    console.error('[Test] CoT engine test failed:', error.message);
    results.cotEngine.error = error.message;
  }

  // Summary
  console.log('\n========================================');
  console.log('📊 Test Summary');
  console.log('========================================');
  console.log(`  Agent Steps:  ${results.agentSteps.success ? '✅ PASS' : '❌ FAIL'}`);
  console.log(`  CoT Engine:   ${results.cotEngine.success ? '✅ PASS' : '❌ FAIL'}`);
  
  if (results.agentSteps.error) {
    console.log(`  Agent Error:  ${results.agentSteps.error}`);
  }
  if (results.cotEngine.error) {
    console.log(`  CoT Error:    ${results.cotEngine.error}`);
  }

  const allPassed = results.agentSteps.success && results.cotEngine.success;
  console.log('\n========================================');
  console.log(allPassed ? '✅ All tests passed!' : '❌ Some tests failed');
  console.log('========================================\n');

  return allPassed;
}

// Run tests
runAllTests().then(success => {
  process.exit(success ? 0 : 1);
}).catch(error => {
  console.error('Test suite error:', error);
  process.exit(1);
});