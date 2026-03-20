/**
 * CoT 思维链调用测试
 * 测试思维链引擎的完整调用流程
 */

import { CoTEngine } from '../src/cot/cot-engine';
import { CoTStepType } from '../src/cot/types';
import { createTask } from '../src/core/task';

async function runTest() {
  console.log('='.repeat(60));
  console.log('CoT 思维链调用测试');
  console.log('='.repeat(60));

  // 1. 创建 CoT 引擎
  const engine = new CoTEngine({
    maxSteps: 10,
    enableReflection: true,
    enableBranching: false,
  });
  console.log('\n[TEST] 1. CoT 引擎创建成功');

  // 2. 创建任务
  const task = createTask({
    type: 'cot',
    payload: { problem: '解决一个数学问题' },
    agentId: 'test-agent',
  });
  console.log('[TEST] 2. 任务创建成功:', task.id);

  // 3. 创建思维链
  const chain = engine.createChain(task, {
    problem: '计算 1+2+3+...+100',
    difficulty: 'easy',
  });
  console.log('[TEST] 3. 思维链创建成功:', chain.id);

  // 4. 添加思考步骤
  console.log('\n[TEST] 4. 添加思维步骤...');
  
  // 步骤 1: 思考
  engine.createStep(
    chain.id,
    CoTStepType.THOUGHT,
    '这是一个等差数列求和问题',
    '识别问题类型',
    { confidence: 0.9 }
  );
  console.log('  - 步骤 1 (THOUGHT): 等差数列求和问题');

  // 步骤 2: 思考
  engine.createStep(
    chain.id,
    CoTStepType.THOUGHT,
    '等差数列求和公式：Sn = n(a1 + an) / 2',
    '回忆求和公式',
    { confidence: 0.95 }
  );
  console.log('  - 步骤 2 (THOUGHT): 求和公式');

  // 步骤 3: 动作
  engine.createStep(
    chain.id,
    CoTStepType.ACTION,
    '应用公式：n=100, a1=1, an=100',
    '代入数值',
    { confidence: 0.9 }
  );
  console.log('  - 步骤 3 (ACTION): 应用公式');

  // 步骤 4: 观察
  engine.createStep(
    chain.id,
    CoTStepType.OBSERVATION,
    'Sn = 100 * (1 + 100) / 2 = 100 * 101 / 2 = 5050',
    '计算结果',
    { confidence: 1.0 }
  );
  console.log('  - 步骤 4 (OBSERVATION): 计算结果 5050');

  // 步骤 5: 反思
  engine.createStep(
    chain.id,
    CoTStepType.REFLECTION,
    '验证：使用另一种方法 (1+99)+(2+98)+...+(50+50)+100 = 100*50+50 = 5050',
    '验证答案正确性',
    { confidence: 0.95 }
  );
  console.log('  - 步骤 5 (REFLECTION): 验证答案');

  // 步骤 6: 结论
  engine.createStep(
    chain.id,
    CoTStepType.CONCLUSION,
    '答案是 5050',
    '得出最终结论',
    { confidence: 1.0 }
  );
  console.log('  - 步骤 6 (CONCLUSION): 最终答案 5050');

  // 5. 执行思维链
  console.log('\n[TEST] 5. 执行思维链...');
  
  // 监听事件
  (engine as any).on('step:started', (data: any) => {
    console.log(`  [EVENT] 步骤开始：${data.step.id} (${data.step.type})`);
  });

  (engine as any).on('step:completed', (data: any) => {
    console.log(`  [EVENT] 步骤完成：${data.step.id} (${data.step.type})`);
  });

  // 执行所有步骤
  for (let i = 0; i < 6; i++) {
    try {
      await engine.nextStep(chain.id);
    } catch (error: any) {
      console.log(`  [EVENT] 执行步骤 ${i} 时：${error.message}`);
    }
  }

  // 6. 获取思维链状态
  console.log('\n[TEST] 6. 获取思维链状态...');
  const status = engine.getChainStatus(chain.id);
  if (status) {
    console.log(`  - 思维链 ID: ${status.id}`);
    console.log(`  - 任务 ID: ${status.taskId}`);
    console.log(`  - 状态：${status.status}`);
    console.log(`  - 当前步骤：${status.currentStep}`);
    console.log(`  - 总步骤数：${status.steps.length}`);
  }

  // 7. 导出思维链
  console.log('\n[TEST] 7. 导出思维链...');
  
  // JSON 格式
  const jsonExport = engine.exportChain(chain.id, 'json');
  console.log('\n  [JSON 导出]:');
  console.log('  ' + jsonExport.split('\n').slice(0, 10).join('\n  '));
  console.log('  ...');

  // Markdown 格式
  const markdownExport = engine.exportChain(chain.id, 'markdown');
  console.log('\n  [Markdown 导出]:');
  console.log('  ' + markdownExport.split('\n').slice(0, 15).join('\n  '));
  console.log('  ...');

  // Mermaid 格式
  const mermaidExport = engine.exportChain(chain.id, 'mermaid');
  console.log('\n  [Mermaid 导出]:');
  console.log('  ' + mermaidExport);

  // 8. 可视化
  console.log('\n[TEST] 8. 生成可视化数据...');
  const visualization = engine.toVisualization(chain.id);
  console.log(`  - 总步骤数：${visualization.statistics.totalSteps}`);
  console.log(`  - 完成步骤数：${visualization.statistics.completedSteps}`);
  console.log(`  - 平均置信度：${visualization.statistics.averageConfidence}`);
  console.log(`  - 耗时：${visualization.statistics.duration}ms`);
  
  console.log('\n  步骤列表:');
  visualization.steps.forEach((step, index) => {
    console.log(`    ${index + 1}. ${step.icon} ${step.type}: ${step.content.substring(0, 30)}...`);
  });

  // 9. 清理
  console.log('\n[TEST] 9. 清理...');
  engine.cleanup();
  console.log('  - 清理完成');

  console.log('\n' + '='.repeat(60));
  console.log('测试完成！');
  console.log('='.repeat(60));
}

// 运行测试
runTest().catch(console.error);