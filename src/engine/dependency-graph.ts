import { LinkageRule } from './types';

/**
 * 依赖图 - 有向图结构
 * 节点：字段 ID
 * 边：触发字段 -> 规则（当触发字段变化时，需执行的规则）
 *
 * 支持 [*] 通配符：contacts[*].phone 表示数组所有行的 phone 字段
 */
export class DependencyGraph {
  /** sourceFieldId -> Set<ruleId> */
  private triggerMap: Map<string, Set<string>> = new Map();
  /** ruleId -> LinkageRule */
  private ruleMap: Map<string, LinkageRule> = new Map();
  /** 目标字段 -> 依赖它的源字段（用于循环检测） */
  private targetToSources: Map<string, Set<string>> = new Map();
  /** 通配符触发模式列表：pattern -> Set<ruleId> */
  private wildcardTriggers: Map<string, Set<string>> = new Map();

  /**
   * 解析所有规则，构建依赖图
   * 支持 [*] 通配符模式
   */
  build(rules: LinkageRule[]): void {
    this.triggerMap.clear();
    this.ruleMap.clear();
    this.targetToSources.clear();
    this.wildcardTriggers.clear();

    for (const rule of rules) {
      if (rule.enabled === false) continue;

      this.ruleMap.set(rule.id, rule);

      // 建立 trigger -> rule 的映射
      for (const triggerField of rule.trigger) {
        if (this.isWildcardPattern(triggerField)) {
          // 通配符模式单独存储
          if (!this.wildcardTriggers.has(triggerField)) {
            this.wildcardTriggers.set(triggerField, new Set());
          }
          this.wildcardTriggers.get(triggerField)!.add(rule.id);
        } else {
          if (!this.triggerMap.has(triggerField)) {
            this.triggerMap.set(triggerField, new Set());
          }
          this.triggerMap.get(triggerField)!.add(rule.id);
        }
      }

      // 建立 target -> source 的映射（用于循环检测）
      const targets = [
        ...rule.actions.map((a) => a.target),
        ...(rule.elseActions?.map((a) => a.target) || []),
      ];

      for (const target of targets) {
        if (!this.targetToSources.has(target)) {
          this.targetToSources.set(target, new Set());
        }
        for (const trigger of rule.trigger) {
          this.targetToSources.get(target)!.add(trigger);
        }
      }
    }
  }

  /**
   * O(1) 查找：当某个字段变化时，受影响的规则列表
   * 同时匹配精确字段和 [*] 通配符模式
   * 结果按 priority 降序排列
   */
  getAffectedRules(fieldId: string): LinkageRule[] {
    const ruleIds = new Set<string>();

    // 1. 精确匹配
    const exactMatch = this.triggerMap.get(fieldId);
    if (exactMatch) {
      for (const id of exactMatch) ruleIds.add(id);
    }

    // 2. 通配符匹配：将 fieldId 与 [*] 模式比对
    // 例如 contacts[2].phone 匹配 contacts[*].phone
    for (const [pattern, patternRuleIds] of this.wildcardTriggers) {
      if (this.matchWildcard(pattern, fieldId)) {
        for (const id of patternRuleIds) ruleIds.add(id);
      }
    }

    const rules: LinkageRule[] = [];
    for (const ruleId of ruleIds) {
      const rule = this.ruleMap.get(ruleId);
      if (rule) rules.push(rule);
    }

    // 按优先级排序（高优先级先执行）
    return rules.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
  }

  /**
   * 判断是否为通配符模式
   */
  isWildcardPattern(fieldId: string): boolean {
    return fieldId.includes('[*]');
  }

  /**
   * 通配符匹配
   * contacts[*].phone 匹配 contacts[0].phone, contacts[1].phone, ...
   * 也支持 [*].phone 匹配任意数组的 phone 子字段
   */
  matchWildcard(pattern: string, fieldId: string): boolean {
    if (!this.isWildcardPattern(pattern)) return pattern === fieldId;

    // 将通配符模式转为正则
    // contacts[*].phone -> ^contacts\[\d+\]\.phone$
    const regexStr = '^' + pattern
      .replace(/[.*+?^${}()|[\]\\]/g, (ch) => {
        // [*] 保留为特殊处理
        if (ch === '[' || ch === ']') return ch;
        return '\\' + ch;
      })
      .replace(/\[\*\]/g, '\\[\\d+\\]') + '$';

    try {
      return new RegExp(regexStr).test(fieldId);
    } catch {
      return false;
    }
  }

  /**
   * 将通配符 target 展开为具体字段路径
   * 例如 contacts[*].email + index=2 -> contacts[2].email
   * 如果 target 不是通配符，原样返回
   */
  resolveWildcardTarget(targetPattern: string, sourceFieldId: string): string {
    if (!this.isWildcardPattern(targetPattern)) return targetPattern;

    // 从 sourceFieldId 提取数组索引
    const indexMatch = sourceFieldId.match(/\[(\d+)\]/);
    if (!indexMatch) return targetPattern;

    const index = indexMatch[1];
    return targetPattern.replace(/\[\*\]/g, `[${index}]`);
  }

  /**
   * 循环依赖检测 - 使用 DFS
   * 返回循环路径，无循环返回 null
   */
  detectCycle(): string[] | null {
    const visited = new Set<string>();
    const recursionStack = new Set<string>();
    const path: string[] = [];

    const dfs = (node: string): string[] | null => {
      visited.add(node);
      recursionStack.add(node);
      path.push(node);

      // 获取该字段作为 trigger 时影响的目标字段
      const ruleIds = this.triggerMap.get(node);
      if (ruleIds) {
        for (const ruleId of ruleIds) {
          const rule = this.ruleMap.get(ruleId);
          if (!rule) continue;

          const targets = [
            ...rule.actions.map((a) => a.target),
            ...(rule.elseActions?.map((a) => a.target) || []),
          ];

          for (const target of targets) {
            if (!visited.has(target)) {
              const cycle = dfs(target);
              if (cycle) return cycle;
            } else if (recursionStack.has(target)) {
              // 发现循环
              const cycleStart = path.indexOf(target);
              return [...path.slice(cycleStart), target];
            }
          }
        }
      }

      path.pop();
      recursionStack.delete(node);
      return null;
    };

    // 对所有 trigger 字段执行 DFS
    for (const node of this.triggerMap.keys()) {
      if (!visited.has(node)) {
        const cycle = dfs(node);
        if (cycle) return cycle;
      }
    }

    return null;
  }

  /**
   * 拓扑排序 - 确定字段处理顺序
   * 确保依赖关系正确（被依赖的先处理）
   */
  topologicalSort(): string[] {
    const inDegree = new Map<string, number>();
    const allNodes = new Set<string>();

    // 收集所有节点
    for (const [trigger, ruleIds] of this.triggerMap) {
      allNodes.add(trigger);
      for (const ruleId of ruleIds) {
        const rule = this.ruleMap.get(ruleId);
        if (!rule) continue;
        const targets = rule.actions.map((a) => a.target);
        targets.forEach((t) => allNodes.add(t));
      }
    }

    // 初始化入度
    for (const node of allNodes) {
      inDegree.set(node, 0);
    }

    // 计算入度
    for (const [, ruleIds] of this.triggerMap) {
      for (const ruleId of ruleIds) {
        const rule = this.ruleMap.get(ruleId);
        if (!rule) continue;
        for (const action of rule.actions) {
          inDegree.set(action.target, (inDegree.get(action.target) ?? 0) + 1);
        }
      }
    }

    // BFS 拓扑排序
    const queue: string[] = [];
    for (const [node, degree] of inDegree) {
      if (degree === 0) queue.push(node);
    }

    const result: string[] = [];
    while (queue.length > 0) {
      const current = queue.shift()!;
      result.push(current);

      const ruleIds = this.triggerMap.get(current);
      if (!ruleIds) continue;

      for (const ruleId of ruleIds) {
        const rule = this.ruleMap.get(ruleId);
        if (!rule) continue;
        for (const action of rule.actions) {
          const newDegree = (inDegree.get(action.target) ?? 1) - 1;
          inDegree.set(action.target, newDegree);
          if (newDegree === 0) queue.push(action.target);
        }
      }
    }

    return result;
  }

  /**
   * 获取所有触发字段
   */
  getAllTriggerFields(): string[] {
    return Array.from(this.triggerMap.keys());
  }

  /**
   * 获取字段的所有下游字段（直接 + 间接）
   */
  getDownstreamFields(fieldId: string): string[] {
    const visited = new Set<string>();
    const queue = [fieldId];

    while (queue.length > 0) {
      const current = queue.shift()!;
      const ruleIds = this.triggerMap.get(current);
      if (!ruleIds) continue;

      for (const ruleId of ruleIds) {
        const rule = this.ruleMap.get(ruleId);
        if (!rule) continue;
        for (const action of rule.actions) {
          if (!visited.has(action.target)) {
            visited.add(action.target);
            queue.push(action.target);
          }
        }
      }
    }

    return Array.from(visited);
  }
}
