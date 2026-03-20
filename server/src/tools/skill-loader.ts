/**
 * Skill Loader - Load Claude Skills
 *
 * Supports loading skills from SKILL.md files and providing them to Agent
 */

// Check if running in Node.js environment
const isNode = typeof process !== 'undefined' && process.versions?.node;

/**
 * Skill data structure
 */
export interface Skill {
  name: string
  description: string
  content: string
  license?: string
  allowedTools?: string[]
  metadata?: Record<string, string>
  skillPath?: string
}

/**
 * Skill loader
 * Note: This loader is only available in Node.js environment
 */
export class SkillLoader {
  private skillsDir: string
  private loadedSkills: Map<string, Skill> = new Map()

  /**
   * Initialize Skill Loader
   * @param skillsDir - Skills directory path
   */
  constructor(skillsDir: string = './skills') {
    this.skillsDir = skillsDir
  }

  /**
   * Load single skill from SKILL.md file
   * @param skillPath - SKILL.md file path
   * @returns Skill object, or null if loading fails
   */
  loadSkill(skillPath: string): Skill | null {
    if (!isNode) {
      console.warn('SkillLoader is not available in browser environment')
      return null
    }

    try {
      const fs = require('fs')
      const content = fs.readFileSync(skillPath, 'utf-8')

      // Parse YAML frontmatter
      const frontmatterMatch = content.match(/^---\n(.*?)\n---\n(.*)$/s)

      if (!frontmatterMatch) {
        console.warn(`⚠️  ${skillPath} missing YAML frontmatter`)
        return null
      }

      const frontmatterText = frontmatterMatch[1]
      const skillContent = frontmatterMatch[2].trim()

      // Parse YAML (simple YAML parser for frontmatter)
      let frontmatter: Record<string, any>
      try {
        frontmatter = this.parseYaml(frontmatterText)
      } catch (e) {
        console.error(`❌ Failed to parse YAML frontmatter: ${e}`)
        return null
      }

      // Required fields
      if (!frontmatter.name || !frontmatter.description) {
        console.warn(`⚠️  ${skillPath} missing required fields (name or description)`)
        return null
      }

      // Get skill directory (parent of SKILL.md)
      const path = require('path')
      const skillDir = path.dirname(skillPath)

      // Replace relative paths in content with absolute paths
      const processedContent = this.processSkillPaths(skillContent, skillDir)

      // Create Skill object
      const skill: Skill = {
        name: frontmatter.name,
        description: frontmatter.description,
        content: processedContent,
        license: frontmatter.license,
        allowedTools: frontmatter['allowed-tools'],
        metadata: frontmatter.metadata,
        skillPath: skillPath
      }

      return skill
    } catch (e) {
      console.error(`❌ Failed to load skill (${skillPath}): ${e}`)
      return null
    }
  }

  /**
   * Simple YAML parser for frontmatter
   */
  private parseYaml(yamlText: string): Record<string, any> {
    const result: Record<string, any> = {}
    const lines = yamlText.split('\n')

    for (const line of lines) {
      const match = line.match(/^(\w+):\s*(.*)$/)
      if (match) {
        const key = match[1]
        let value: any = match[2].trim()

        // Try to parse as array
        if (value.startsWith('[') && value.endsWith(']')) {
          value = value.slice(1, -1).split(',').map((s: string) => s.trim().replace(/^["']|["']$/g, ''))
        }

        result[key] = value
      }
    }

    return result
  }

  /**
   * Process skill content to replace relative paths with absolute paths.
   *
   * Supports Progressive Disclosure Level 3+: converts relative file references
   * to absolute paths so Agent can easily read nested resources.
   */
  private processSkillPaths(content: string, skillDir: string): string {
    if (!isNode) return content

    const fs = require('fs')
    const path = require('path')

    // Pattern 1: Directory-based paths (scripts/, references/, assets/)
    const replaceDirPath = (match: string, prefix: string, relPath: string): string => {
      const absPath = path.join(skillDir, relPath)
      if (fs.existsSync(absPath)) {
        return `${prefix}${absPath}`
      }
      return match
    }

    let processed = content.replace(
      /(python\s+|`)((?:scripts|references|assets)\/[^\s`\)]+)/g,
      replaceDirPath
    )

    // Pattern 2: Direct markdown/document references
    const replaceDocPath = (match: string, prefix: string, filename: string, suffix: string): string => {
      const absPath = path.join(skillDir, filename)
      if (fs.existsSync(absPath)) {
        return `${prefix}\`${absPath}\` (use read_file to access)${suffix}`
      }
      return match
    }

    processed = processed.replace(
      /(see|read|refer to|check)\s+([a-zA-Z0-9_-]+\.(?:md|txt|json|yaml))([.,;\s])/gi,
      replaceDocPath
    )

    // Pattern 3: Markdown links
    const replaceMarkdownLink = (match: string, prefix: string | undefined, linkText: string, filepath: string): string => {
      const cleanPath = filepath.startsWith('./') ? filepath.slice(2) : filepath
      const absPath = path.join(skillDir, cleanPath)

      if (fs.existsSync(absPath)) {
        const prefixStr = prefix ? `${prefix} ` : ''
        return `${prefixStr}[${linkText}](\`${absPath}\`) (use read_file to access)`
      }
      return match
    }

    processed = processed.replace(
      /(?:(Read|See|Check|Refer to|Load|View)\s+)?\[(`?[^`\]]+`?)\]\(((?:\.\/)?[^)]+\.(?:md|txt|json|yaml|js|py|html))\)/gi,
      replaceMarkdownLink
    )

    return processed
  }

  /**
   * Discover and load all skills in the skills directory
   * @returns List of Skills
   */
  discoverSkills(): Skill[] {
    const skills: Skill[] = []

    if (!isNode) {
      console.warn('SkillLoader is not available in browser environment')
      return skills
    }

    const fs = require('fs')
    if (!fs.existsSync(this.skillsDir)) {
      console.warn(`⚠️  Skills directory does not exist: ${this.skillsDir}`)
      return skills
    }

    // Recursively find all SKILL.md files
    this.findSkillFiles(this.skillsDir, skills)

    return skills
  }

  /**
   * Recursively find all SKILL.md files
   */
  private findSkillFiles(dir: string, skills: Skill[]): void {
    if (!isNode) return

    const fs = require('fs')
    const path = require('path')
    const entries = fs.readdirSync(dir, { withFileTypes: true })

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name)

      if (entry.isDirectory()) {
        this.findSkillFiles(fullPath, skills)
      } else if (entry.name === 'SKILL.md') {
        const skill = this.loadSkill(fullPath)
        if (skill) {
          skills.push(skill)
          this.loadedSkills.set(skill.name, skill)
        }
      }
    }
  }

  /**
   * Get loaded skill
   * @param name - Skill name
   * @returns Skill object, or undefined if not found
   */
  getSkill(name: string): Skill | undefined {
    return this.loadedSkills.get(name)
  }

  /**
   * List all loaded skill names
   * @returns List of skill names
   */
  listSkills(): string[] {
    return Array.from(this.loadedSkills.keys())
  }

  /**
   * Generate prompt containing ONLY metadata (name + description) for all skills.
   * This implements Progressive Disclosure - Level 1.
   * @returns Metadata-only prompt string
   */
  getSkillsMetadataPrompt(): string {
    if (this.loadedSkills.size === 0) {
      return ''
    }

    const promptParts: string[] = ['## Available Skills\n']
    promptParts.push('You have access to specialized skills. Each skill provides expert guidance for specific tasks.\n')
    promptParts.push("Load a skill's full content using the appropriate skill tool when needed.\n")

    // List all skills with their descriptions
    for (const skill of this.loadedSkills.values()) {
      promptParts.push(`- \`${skill.name}\`: ${skill.description}`)
    }

    return promptParts.join('\n')
  }

  /**
   * Convert skill to prompt format
   */
  skillToPrompt(skill: Skill): string {
    // Inject skill root directory path for context
    const skillRoot = skill.skillPath ? require('path').dirname(skill.skillPath) : 'unknown'

    return `
# Skill: ${skill.name}

${skill.description}

**Skill Root Directory:** \`${skillRoot}\`

All files and references in this skill are relative to this directory.

---

${skill.content}
`
  }
}
