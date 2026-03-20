/**
 * Skills API - 技能管理接口
 */

import Router from 'koa-router';
import { SkillLoader, Skill } from '../tools/skill-loader';
import { logger } from '../utils/logger';

const router = new Router({ prefix: '/api/skills' });

// 创建 SkillLoader 实例
const skillLoader = new SkillLoader('./skills');

/**
 * GET /api/skills
 * 获取所有技能
 */
router.get('/', async (ctx) => {
  try {
    const skills = skillLoader.discoverSkills();
    
    // 转换为前端友好的格式
    const skillCards = skills.map((skill: Skill) => ({
      name: skill.name,
      description: skill.description,
      path: skill.skillPath,
      allowedTools: skill.allowedTools || []
    }));
    
    ctx.body = skillCards;
  } catch (error) {
    logger.error('SkillsAPI', 'Failed to get skills', error as Error);
    ctx.status = 500;
    ctx.body = { error: 'Failed to get skills' };
  }
});

/**
 * GET /api/skills/:name
 * 获取技能详情
 */
router.get('/:name', async (ctx) => {
  try {
    const { name } = ctx.params;
    const skill = skillLoader.getSkill(name);
    
    if (!skill) {
      ctx.status = 404;
      ctx.body = { error: 'Skill not found' };
      return;
    }
    
    ctx.body = {
      name: skill.name,
      description: skill.description,
      content: skill.content.substring(0, 1000) + (skill.content.length > 1000 ? '...' : ''),
      path: skill.skillPath,
      allowedTools: skill.allowedTools || [],
      metadata: skill.metadata || {}
    };
  } catch (error) {
    logger.error('SkillsAPI', 'Failed to get skill', error as Error);
    ctx.status = 500;
    ctx.body = { error: 'Failed to get skill' };
  }
});

/**
 * POST /api/skills/reload
 * 重新加载所有技能
 */
router.post('/reload', async (ctx) => {
  try {
    skillLoader.discoverSkills();
    
    logger.info('SkillsAPI', 'Skills reloaded');
    
    ctx.body = {
      success: true,
      message: 'Skills reloaded successfully'
    };
  } catch (error) {
    logger.error('SkillsAPI', 'Failed to reload skills', error as Error);
    ctx.status = 500;
    ctx.body = { 
      error: 'Failed to reload skills',
      message: error instanceof Error ? error.message : String(error)
    };
  }
});

export default router;
