import { useEffect, useRef, useMemo } from 'react';
import { useDispatch } from 'react-redux';
import { FormConfig } from '../engine/types';
import { DependencyGraph } from '../engine/dependency-graph';
import { Scheduler } from '../engine/scheduler';
import { ActionExecutor, ActionContext, CascadeMeta } from '../engine/action-executor';
import { SchemaParser } from '../engine/schema-parser';
import { formActions } from '../store/formSlice';
import { setEngineInstances, removeEngineInstances, createCascadeAction } from '../store/middleware';

/**
 * 表单引擎 Hook
 * 负责初始化引擎、构建依赖图、绑定调度器到 Redux
 * 支持 formId 实现多实例隔离
 */
export function useFormEngine(config: FormConfig) {
  const dispatch = useDispatch();
  const formId = config.id;
  const configRef = useRef(config);
  configRef.current = config;

  // 创建引擎实例（与 formId 绑定）
  const engineInstances = useMemo(() => {
    const graph = new DependencyGraph();
    const scheduler = new Scheduler();
    const executor = new ActionExecutor();
    return { graph, scheduler, executor };
  }, []); // 只创建一次

  const { graph, scheduler, executor } = engineInstances;

  // 使用 JSON.stringify(config) 做深比较，避免 config 引用变化导致重初始化
  const configKey = useMemo(() => JSON.stringify(config), [config]);

  useEffect(() => {
    const currentConfig = configRef.current;

    // 1. 验证配置
    const errors = SchemaParser.validate(currentConfig);
    if (errors.length > 0) {
      console.error('[useFormEngine] Config validation errors:', errors);
    }

    // 2. 解析默认值和初始 Meta
    const defaultValues = SchemaParser.extractDefaultValues(currentConfig.fields);
    const fieldMeta = SchemaParser.extractFieldMeta(currentConfig.fields);

    // 3. 初始化表单状态
    dispatch(formActions.initForm({ values: defaultValues, fieldMeta }));

    // 4. 构建依赖图
    graph.build(currentConfig.rules);

    // 循环依赖检测
    const cycle = graph.detectCycle();
    if (cycle) {
      console.warn('[useFormEngine] Circular dependency detected:', cycle.join(' -> '));
    }

    // 5. 绑定执行上下文到 Redux dispatch
    // setValue 支持级联标记：当携带 CascadeMeta 时，使用 createCascadeAction 派发
    const context: ActionContext = {
      setValue: (fieldId, value, cascade?: CascadeMeta) => {
        if (cascade) {
          // 级联触发：创建带标记的 action
          const touchedFields = new Set(cascade.touchedFields);
          touchedFields.add(fieldId);
          const action = createCascadeAction(fieldId, value, {
            depth: cascade.depth,
            touchedFields,
            originField: cascade.originField,
          }, formId);
          dispatch(action);
        } else {
          // 用户直接操作
          dispatch(formActions.setValue({ fieldId, value }));
        }
      },
      setVisible: (fieldId, visible) => dispatch(formActions.setVisible({ fieldId, visible })),
      setDisabled: (fieldId, disabled) => dispatch(formActions.setDisabled({ fieldId, disabled })),
      setRequired: (fieldId, required) => dispatch(formActions.setRequired({ fieldId, required })),
      setOptions: (fieldId, options) => dispatch(formActions.setOptions({ fieldId, options })),
      setProps: (fieldId, props) => dispatch(formActions.setProps({ fieldId, props })),
      setLoading: (fieldId, loading) => dispatch(formActions.setLoading({ fieldId, loading })),
      resetField: (fieldId) => dispatch(formActions.resetField({ fieldId })),
    };
    executor.setContext(context);

    // 设置调度器的 dispatcher
    scheduler.setDispatcher((actions) => {
      executor.execute(actions);
    });

    // 6. 注册到中间件（支持 formId 多实例隔离）
    setEngineInstances(graph, scheduler, executor, formId);

    // 7. 初始化时执行一次所有规则（确保初始状态正确）
    const rafId = requestAnimationFrame(() => {
      const allTriggers = graph.getAllTriggerFields();
      for (const fieldId of allTriggers) {
        const value = defaultValues[fieldId];
        if (value !== undefined && value !== null) {
          dispatch(formActions.setValue({ fieldId, value }));
        }
      }
    });

    return () => {
      cancelAnimationFrame(rafId);
      scheduler.clear();
      executor.dispose();
      // 注销引擎实例
      removeEngineInstances(formId);
    };
    // 使用 configKey 替代 config，避免引用变化导致重初始化
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configKey, formId, graph, scheduler, executor]);

  return {
    formId,
    graph,
    scheduler,
    executor,
    resetForm: () => {
      const defaultValues = SchemaParser.extractDefaultValues(configRef.current.fields);
      const fieldMeta = SchemaParser.extractFieldMeta(configRef.current.fields);
      dispatch(formActions.resetForm({ values: defaultValues, fieldMeta }));
    },
  };
}
