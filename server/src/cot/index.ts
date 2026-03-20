/**
 * CoT (Chain of Thought) 模块
 * 思维链系统 - 支持显式推理、自我修正、工具集成
 */

// 类型定义
export * from './types';

// CoT 引擎
export { CoTEngine, CoTEngineConfig, cotEngine } from './cot-engine';

// ReAct 引擎
export { ReActEngine, ReActEngineConfig, reactEngine } from './react-engine';

// 步骤迭代器
export { CoTStepIterator, CoTStepIteratorConfig } from './step-iterator';

// 步骤分支管理
export { StepBranchManager, BranchComparison, stepBranchManager } from './step-branching';

// CoT 与记忆集成
export {
  CoTMemoryIntegration,
  InMemoryShortTermMemory,
  CoTShortTermMemory,
  CoTShortTermMemoryItem,
  CoTLongTermMemory,
  CoTLongTermMemoryItem,
  inMemoryShortTermMemory,
  cotMemoryIntegration,
} from './cot-memory-integration';
