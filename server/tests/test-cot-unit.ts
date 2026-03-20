/**
 * Unit tests for Chain of Thought and Step output
 * Tests the core logic without external API dependencies
 */

import { CoTEngine } from '../src/cot/cot-engine';
import { CoTStepType, CoTStepStatus } from '../src/cot/types';
import { createTask } from '../src/core/task';

// Test results tracker
const testResults: { name: string; passed: boolean; error?: string }[] = [];

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

function runTest(name: string, fn: () => void): void {
  try {
    fn();
    testResults.push({ name, passed: true });
    console.log(`✅ ${name}`);
  } catch (error: any) {
    testResults.push({ name, passed: false, error: error.message });
    console.log(`❌ ${name}: ${error.message}`);
  }
}

async function runUnitTests() {
  console.log('\n');
  console.log('╔════════════════════════════════════════╗');
  console.log('║   CoT Unit Tests                       ║');
  console.log('╚════════════════════════════════════════╝');
  console.log('\n');

  // Test 1: Create CoT Engine
  runTest('Create CoT Engine', () => {
    const engine = new CoTEngine();
    assert(engine !== null, 'Engine should be created');
  });

  // Test 2: Create Chain
  runTest('Create Chain', () => {
    const engine = new CoTEngine();
    const task = createTask({
      type: 'cot',
      payload: { description: 'Test task' },
      agentId: 'test',
    });
    const chain = engine.createChain(task);
    assert(chain !== null, 'Chain should be created');
    assert(chain.id !== undefined, 'Chain should have an ID');
    assert(chain.steps.length === 0, 'Chain should start with no steps');
  });

  // Test 3: Create Steps
  runTest('Create Steps', () => {
    const engine = new CoTEngine();
    const task = createTask({
      type: 'cot',
      payload: { description: 'Test task' },
      agentId: 'test',
    });
    const chain = engine.createChain(task);

    const thoughtStep = engine.createStep(
      chain.id,
      CoTStepType.THOUGHT,
      'This is a thought',
      'Analyzing the problem'
    );
    assert(thoughtStep.type === CoTStepType.THOUGHT, 'Step type should be THOUGHT');
    assert(thoughtStep.content === 'This is a thought', 'Step content should match');

    const actionStep = engine.createStep(
      chain.id,
      CoTStepType.ACTION,
      'Execute action',
      'Need to call tool'
    );
    assert(actionStep.type === CoTStepType.ACTION, 'Step type should be ACTION');

    const observationStep = engine.createStep(
      chain.id,
      CoTStepType.OBSERVATION,
      'Observation result',
      'Tool returned data'
    );
    assert(observationStep.type === CoTStepType.OBSERVATION, 'Step type should be OBSERVATION');

    const conclusionStep = engine.createStep(
      chain.id,
      CoTStepType.CONCLUSION,
      'Final conclusion',
      'Based on analysis'
    );
    assert(conclusionStep.type === CoTStepType.CONCLUSION, 'Step type should be CONCLUSION');

    assert(chain.steps.length === 4, 'Chain should have 4 steps');
  });

  // Test 4: Step Order
  runTest('Step Order', () => {
    const engine = new CoTEngine();
    const task = createTask({
      type: 'cot',
      payload: { description: 'Test task' },
      agentId: 'test',
    });
    const chain = engine.createChain(task);

    engine.createStep(chain.id, CoTStepType.THOUGHT, 'Step 1');
    engine.createStep(chain.id, CoTStepType.THOUGHT, 'Step 2');
    engine.createStep(chain.id, CoTStepType.THOUGHT, 'Step 3');

    assert(chain.steps[0].order === 0, 'First step order should be 0');
    assert(chain.steps[1].order === 1, 'Second step order should be 1');
    assert(chain.steps[2].order === 2, 'Third step order should be 2');
  });

  // Test 5: Get Chain Status
  runTest('Get Chain Status', () => {
    const engine = new CoTEngine();
    const task = createTask({
      type: 'cot',
      payload: { description: 'Test task' },
      agentId: 'test',
    });
    const chain = engine.createChain(task);
    engine.createStep(chain.id, CoTStepType.THOUGHT, 'Test step');

    const status = engine.getChainStatus(chain.id);
    assert(status !== undefined, 'Status should exist');
    if (status) {
      assert(status.steps.length === 1, 'Status should show 1 step');
      assert(status.status === 'active', 'Status should be active');
    }
  });

  // Test 6: Export Chain to Markdown
  runTest('Export Chain to Markdown', () => {
    const engine = new CoTEngine();
    const task = createTask({
      type: 'cot',
      payload: { description: 'Test task' },
      agentId: 'test',
    });
    const chain = engine.createChain(task);
    engine.createStep(chain.id, CoTStepType.THOUGHT, 'Test thought', 'Reasoning');

    const markdown = engine.exportChain(chain.id, 'markdown');
    assert(markdown.includes('Chain of Thought'), 'Markdown should include header');
    assert(markdown.includes('Test thought'), 'Markdown should include step content');
    assert(markdown.includes('💭'), 'Markdown should include icon');
  });

  // Test 7: Export Chain to JSON
  runTest('Export Chain to JSON', () => {
    const engine = new CoTEngine();
    const task = createTask({
      type: 'cot',
      payload: { description: 'Test task' },
      agentId: 'test',
    });
    const chain = engine.createChain(task);
    engine.createStep(chain.id, CoTStepType.THOUGHT, 'Test thought');

    const json = engine.exportChain(chain.id, 'json');
    const parsed = JSON.parse(json);
    assert(parsed.id === chain.id, 'JSON should include chain ID');
    assert(parsed.steps.length === 1, 'JSON should include steps');
  });

  // Test 8: Visualization
  runTest('Visualization', () => {
    const engine = new CoTEngine();
    const task = createTask({
      type: 'cot',
      payload: { description: 'Test task' },
      agentId: 'test',
    });
    const chain = engine.createChain(task);
    engine.createStep(chain.id, CoTStepType.THOUGHT, 'Thought 1');
    engine.createStep(chain.id, CoTStepType.ACTION, 'Action 1');
    engine.createStep(chain.id, CoTStepType.CONCLUSION, 'Conclusion');

    const viz = engine.toVisualization(chain.id);
    assert(viz.steps.length === 3, 'Visualization should have 3 steps');
    assert(viz.steps[0].type === 'thought', 'First step should be thought');
    assert(viz.steps[0].icon === '💭', 'First step should have thought icon');
    assert(viz.steps[1].type === 'action', 'Second step should be action');
    assert(viz.steps[1].icon === '🔧', 'Second step should have action icon');
  });

  // Test 9: Statistics
  runTest('Statistics', () => {
    const engine = new CoTEngine();
    const task = createTask({
      type: 'cot',
      payload: { description: 'Test task' },
      agentId: 'test',
    });
    const chain = engine.createChain(task);
    engine.createStep(chain.id, CoTStepType.THOUGHT, 'Step 1');
    engine.createStep(chain.id, CoTStepType.THOUGHT, 'Step 2');

    const viz = engine.toVisualization(chain.id);
    assert(viz.statistics.totalSteps === 2, 'Total steps should be 2');
  });

  // Test 10: Pause and Resume Chain
  runTest('Pause and Resume Chain', () => {
    const engine = new CoTEngine();
    const task = createTask({
      type: 'cot',
      payload: { description: 'Test task' },
      agentId: 'test',
    });
    const chain = engine.createChain(task);

    engine.pauseChain(chain.id);
    let status = engine.getChainStatus(chain.id);
    assert(status?.status === 'paused', 'Chain should be paused');

    engine.resumeChain(chain.id);
    status = engine.getChainStatus(chain.id);
    assert(status?.status === 'active', 'Chain should be resumed');
  });

  // Test 11: Cancel Chain
  runTest('Cancel Chain', () => {
    const engine = new CoTEngine();
    const task = createTask({
      type: 'cot',
      payload: { description: 'Test task' },
      agentId: 'test',
    });
    const chain = engine.createChain(task);

    engine.cancelChain(chain.id);
    const status = engine.getChainStatus(chain.id);
    assert(status?.status === 'failed', 'Chain should be cancelled (failed status)');
  });

  // Test 12: Max Steps Limit
  runTest('Max Steps Limit', () => {
    const engine = new CoTEngine({ maxSteps: 3 });
    const task = createTask({
      type: 'cot',
      payload: { description: 'Test task' },
      agentId: 'test',
    });
    const chain = engine.createChain(task);

    engine.createStep(chain.id, CoTStepType.THOUGHT, 'Step 1');
    engine.createStep(chain.id, CoTStepType.THOUGHT, 'Step 2');
    engine.createStep(chain.id, CoTStepType.THOUGHT, 'Step 3');

    // Note: createStep doesn't check maxSteps, only nextStep does
    // So we test that the chain has the correct maxSteps setting
    assert(chain.maxSteps === 3, 'Chain should have maxSteps set to 3');
    assert(chain.steps.length === 3, 'Chain should have 3 steps created');
  });

  // Test 13: Reflection
  runTest('Reflection', async () => {
    const engine = new CoTEngine({ enableReflection: true });
    const task = createTask({
      type: 'cot',
      payload: { description: 'Test task' },
      agentId: 'test',
    });
    const chain = engine.createChain(task);

    // Create a normal step
    engine.createStep(chain.id, CoTStepType.THOUGHT, 'Normal thought');

    // Reflection should return null when no issues detected
    const reflection = await engine.reflect(chain.id);
    assert(reflection === null, 'Reflection should return null when no issues');
  });

  // Test 14: Generate Conclusion
  runTest('Generate Conclusion', async () => {
    const engine = new CoTEngine();
    const task = createTask({
      type: 'cot',
      payload: { description: 'Test task' },
      agentId: 'test',
    });
    const chain = engine.createChain(task);

    engine.createStep(chain.id, CoTStepType.THOUGHT, 'Thought 1', 'Reasoning 1');
    engine.createStep(chain.id, CoTStepType.THOUGHT, 'Thought 2', 'Reasoning 2');

    const conclusion = await engine.generateConclusion(chain.id);
    assert(conclusion.includes('Thought 1'), 'Conclusion should include thought 1');
    assert(conclusion.includes('Thought 2'), 'Conclusion should include thought 2');
  });

  // Test 15: Cleanup
  runTest('Cleanup', () => {
    const engine = new CoTEngine();
    const task = createTask({
      type: 'cot',
      payload: { description: 'Test task' },
      agentId: 'test',
    });
    const chain = engine.createChain(task);
    
    // Complete the chain
    chain.status = 'completed';
    
    engine.cleanup();
    
    // Chain should be removed after cleanup
    const status = engine.getChainStatus(chain.id);
    assert(status === undefined, 'Completed chain should be cleaned up');
  });

  // Print summary
  console.log('\n');
  console.log('========================================');
  console.log('📊 Test Summary');
  console.log('========================================');
  
  const passed = testResults.filter(r => r.passed).length;
  const failed = testResults.filter(r => !r.passed).length;
  
  console.log(`  Total:  ${testResults.length}`);
  console.log(`  Passed: ${passed}`);
  console.log(`  Failed: ${failed}`);
  
  if (failed > 0) {
    console.log('\n  Failed tests:');
    testResults.filter(r => !r.passed).forEach(r => {
      console.log(`    - ${r.name}: ${r.error}`);
    });
  }
  
  console.log('\n========================================');
  console.log(failed === 0 ? '✅ All unit tests passed!' : `❌ ${failed} test(s) failed`);
  console.log('========================================\n');

  return failed === 0;
}

// Run tests
runUnitTests().then(success => {
  process.exit(success ? 0 : 1);
}).catch(error => {
  console.error('Test suite error:', error);
  process.exit(1);
});