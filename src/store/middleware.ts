import { Middleware, AnyAction } from '@reduxjs/toolkit';
import { DependencyGraph } from '../engine/dependency-graph';
import { evaluateCondition } from '../engine/condition-evaluator';
import { Scheduler } from '../engine/scheduler';
import { ActionExecutor, ActionContext } from '../engine/action-executor';
import {
  Action,
  LinkageRule,
  TraceRecord,
} from '../engine/types';
import type { CascadeMeta } from '../engine/action-executor';
import { formActions } from './formSlice';
import { traceActions } from './traceSlice';

/** 延迟引用 RootState 避免循环依赖 */
interface StoreApi {
  getState: () => {
    form: { values: Record<string, unknown> };
    trace: { enabled: boolean };
  };
  dispatch: (action: AnyAction) => void;
}

/** 引擎实例注册表 - 支持多表单实例隔离 */
interface EngineInstance {
  graph: DependencyGraph;
  scheduler: Scheduler;
  executor: ActionExecutor;
}

/** 按 formId 注册引擎实例 */
const engineRegistry = new Map<string, EngineInstance>();

/**
 * 注册引擎实例（由 useFormEngine Hook 调用）
 */
export function setEngineInstances(
  graph: DependencyGraph,
  sched: Scheduler,
  executor: ActionExecutor,
  formId: string
): void {
  engineRegistry.set(formId, { graph, scheduler: sched, executor });
}

/**
 * 注销引擎实例（表单卸载时调用）
 */
export function removeEngineInstances(formId: string): void {
  engineRegistry.delete(formId);
}

/**
 * 获取所有已注册的引擎实例
 */
function getAllEngineInstances(): EngineInstance[] {
  return Array.from(engineRegistry.values());
}

/**
 * 级联追踪上下文
 * 每次用户触发联动时创建一个新实例，避免模块级共享状态
 * 通过 dispatcher 传递给 Scheduler，使 microtask 边界后仍保持追踪
 */
interface CascadeContext {
  depth: number;
  maxDepth: number;
  touchedFields: Set<string>;
  originField: string;
}

const DEFAULT_MAX_DEPTH = 10;

/**
 * 标记某个 action 是否为引擎内部派发的（非用户操作）
 * 通过 action payload 中的 __cascade 标记区分
 */
const CASCADE_FLAG = '__cascade';
const CASCADE_FORM_ID = '__formId';
const CASCADE_DEPTH = '__cascadeDepth';
const CASCADE_TOUCHED = '__touchedFields';
const CASCADE_ORIGIN = '__originField';

/**
 * 联动中间件
 * 监听 form/setValue 动作，触发依赖图查找和条件求值
 * 支持级联深度限制、循环检测、多表单实例隔离
 */
export const linkageMiddleware: Middleware = (store) => {
  return (next) => (action) => {
    // 在 next() 之前进行循环检测
    if (formActions.setValue.match(action)) {
      const cascadeFlag = (action as AnyAction & { [CASCADE_FLAG]?: boolean })[CASCADE_FLAG];
      const touchedFields = (action as AnyAction & { [CASCADE_TOUCHED]?: Set<string> })[CASCADE_TOUCHED];
      const depth = (action as AnyAction & { [CASCADE_DEPTH]?: number })[CASCADE_DEPTH] ?? 0;
      const originField = (action as AnyAction & { [CASCADE_ORIGIN]?: string })[CASCADE_ORIGIN] ?? action.payload.fieldId;

      // 级联触发 - 在 next() 之前检查
      if (cascadeFlag) {
        // 深度超限 - 阻止状态更新
        if (depth >= DEFAULT_MAX_DEPTH) {
          console.warn(
            `[LinkageMiddleware] Cascade depth limit reached (${depth}). ` +
            `Field "${action.payload.fieldId}" change from "${originField}" is blocked.`
          );
          return null; // 不调用 next()，阻止状态更新
        }

        // 同一级联链中重复触发同一字段 - 阻止状态更新
        if (touchedFields && touchedFields.has(action.payload.fieldId)) {
          console.warn(
            `[LinkageMiddleware] Circular linkage detected. Field "${action.payload.fieldId}" is already ` +
            `in the current cascade chain from "${originField}".`
          );
          return null; // 不调用 next()，阻止状态更新
        }
      }
    }

    // 执行状态更新
    const result = next(action);

    // 在 next() 之后触发联动逻辑
    if (formActions.setValue.match(action)) {
      const cascadeFlag = (action as AnyAction & { [CASCADE_FLAG]?: boolean })[CASCADE_FLAG];
      const formId = (action as AnyAction & { [CASCADE_FORM_ID]?: string })[CASCADE_FORM_ID];
      const depth = (action as AnyAction & { [CASCADE_DEPTH]?: number })[CASCADE_DEPTH] ?? 0;
      const touchedFields = (action as AnyAction & { [CASCADE_TOUCHED]?: Set<string> })[CASCADE_TOUCHED];
      const originField = (action as AnyAction & { [CASCADE_ORIGIN]?: string })[CASCADE_ORIGIN] ?? action.payload.fieldId;

      const { fieldId, value } = action.payload;

      // 构建级联上下文
      const ctx: CascadeContext = {
        depth: cascadeFlag ? depth : 0,
        maxDepth: DEFAULT_MAX_DEPTH,
        touchedFields: cascadeFlag && touchedFields ? new Set(touchedFields) : new Set([fieldId]),
        originField: cascadeFlag ? originField : fieldId,
      };

      // 触发联动
      handleFieldChange(store, fieldId, value, ctx, formId);
    }

    return result;
  };
};

/**
 * 处理字段变化 -> 触发联动
 */
function handleFieldChange(
  store: StoreApi,
  fieldId: string,
  value: unknown,
  ctx: CascadeContext,
  formId?: string
): void {
  // 获取引擎实例（支持多实例）
  const instances = formId ? engineRegistry.get(formId) : undefined;
  if (!instances) {
    // 如果没有指定 formId，尝试所有已注册实例
    const allInstances = getAllEngineInstances();
    if (allInstances.length === 0) return;
    // 只处理第一个匹配的实例
    for (const inst of allInstances) {
      const affectedRules = inst.graph.getAffectedRules(fieldId);
      if (affectedRules.length > 0) {
        processFieldChangeForInstance(store, fieldId, value, ctx, inst);
        break;
      }
    }
    return;
  }

  processFieldChangeForInstance(store, fieldId, value, ctx, instances);
}

/**
 * 对单个引擎实例处理字段变化
 */
function processFieldChangeForInstance(
  store: StoreApi,
  fieldId: string,
  value: unknown,
  ctx: CascadeContext,
  instances: EngineInstance
): void {
  const { graph, scheduler, executor } = instances;

  // 1. 通过依赖图查找受影响的规则
  const affectedRules = graph.getAffectedRules(fieldId);
  if (affectedRules.length === 0) return;

  const state = store.getState();
  const formValues = state.form.values as Record<string, unknown>;

  const startTime = performance.now();

  // 2. 对每条规则求值条件表达式
  for (const rule of affectedRules) {
    processRule(store, rule, formValues, fieldId, value, startTime, executor, scheduler, graph, ctx);
  }
}

/**
 * 处理单条规则
 */
function processRule(
  store: StoreApi,
  rule: LinkageRule,
  formValues: Record<string, unknown>,
  triggerField: string,
  triggerValue: unknown,
  startTime: number,
  executor: ActionExecutor,
  scheduler: Scheduler,
  graph: DependencyGraph,
  ctx: CascadeContext
): void {
  const conditionResult = evaluateCondition(rule.condition, formValues);

  // 根据条件结果选择要执行的 Actions
  const actionsToExecute: Action[] = conditionResult
    ? rule.actions
    : rule.elseActions || [];

  if (actionsToExecute.length === 0) return;

  // 解析通配符 target
  const resolvedActions = actionsToExecute.map((action) => {
    if (graph.isWildcardPattern(action.target)) {
      const resolvedTarget = graph.resolveWildcardTarget(action.target, triggerField);
      return { ...action, target: resolvedTarget };
    }
    return action;
  });

  // 将级联上下文附加到 Actions 上，通过 Scheduler 传递到 flush 阶段
  const cascadedActions = resolvedActions.map((action) => ({
    ...action,
    // 附加级联信息，供 flush 时重新派发使用
    _cascadeDepth: ctx.depth + 1,
    _touchedFields: new Set(ctx.touchedFields),
    _originField: ctx.originField,
  } as Action & { _cascadeDepth: number; _touchedFields: Set<string>; _originField: string }));

  // 将解析后的 Actions 入队调度器
  scheduler.enqueue(cascadedActions, rule.debounce);

  // 记录追踪信息
  const state = store.getState();
  if (state.trace.enabled) {
    const traceRecord: TraceRecord = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: Date.now(),
      triggerField,
      triggerValue,
      rule,
      conditionResult,
      executedActions: resolvedActions,
      affectedFields: resolvedActions.map((a) => a.target),
      duration: performance.now() - startTime,
      cascadeDepth: ctx.depth,
    };
    store.dispatch(traceActions.addRecord(traceRecord));
  }
}

/**
 * 创建带级联标记的 setValue action
 * 由 ActionExecutor 调用，确保 Scheduler flush 后的 dispatch 仍携带级联上下文
 */
export function createCascadeAction(
  fieldId: string,
  value: unknown,
  meta: CascadeMeta,
  formId?: string
): AnyAction {
  const action = formActions.setValue({ fieldId, value });
  return {
    ...action,
    [CASCADE_FLAG]: true,
    [CASCADE_FORM_ID]: formId,
    [CASCADE_DEPTH]: meta.depth,
    [CASCADE_TOUCHED]: meta.touchedFields,
    [CASCADE_ORIGIN]: meta.originField,
  };
}

export type { CascadeContext };
