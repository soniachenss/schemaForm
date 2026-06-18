import React, { createContext, useContext } from 'react';
import { DependencyGraph } from '../engine/dependency-graph';
import { Scheduler } from '../engine/scheduler';
import { ActionExecutor, ActionContext } from '../engine/action-executor';
import { FormConfig } from '../engine/types';

/** 引擎实例上下文 */
export interface EngineContextValue {
  formId: string;
  graph: DependencyGraph;
  scheduler: Scheduler;
  executor: ActionExecutor;
  config: FormConfig;
  dispatch: (action: unknown) => void;
}

const EngineContext = createContext<EngineContextValue | null>(null);

/**
 * 引擎上下文 Provider
 * 每个 FormRenderer 包裹一个独立的引擎实例
 */
export const EngineProvider: React.FC<{
  value: EngineContextValue;
  children: React.ReactNode;
}> = ({ value, children }) => {
  return (
    <EngineContext.Provider value={value}>
      {children}
    </EngineContext.Provider>
  );
};

/**
 * 获取当前表单的引擎实例
 * 必须在 EngineProvider 内使用
 */
export function useEngineContext(): EngineContextValue {
  const ctx = useContext(EngineContext);
  if (!ctx) {
    throw new Error('[useEngineContext] Must be used within an EngineProvider. ' +
      'Ensure your component is wrapped by FormRenderer.');
  }
  return ctx;
}

/**
 * 获取当前表单 ID（可在 Provider 外安全调用）
 */
export function useFormId(): string | null {
  const ctx = useContext(EngineContext);
  return ctx?.formId ?? null;
}

export { EngineContext };
