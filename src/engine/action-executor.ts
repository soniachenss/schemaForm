import { Action, FieldOption } from './types';

/** 级联元数据（由 Scheduler 传递） */
export interface CascadeMeta {
  depth: number;
  touchedFields: Set<string>;
  originField: string;
}

/** Action 执行上下文 */
export interface ActionContext {
  /** 设置字段值（可携带级联标记） */
  setValue: (fieldId: string, value: unknown, cascade?: CascadeMeta) => void;
  /** 设置字段可见性 */
  setVisible: (fieldId: string, visible: boolean) => void;
  /** 设置字段禁用状态 */
  setDisabled: (fieldId: string, disabled: boolean) => void;
  /** 设置字段必填状态 */
  setRequired: (fieldId: string, required: boolean) => void;
  /** 设置字段选项 */
  setOptions: (fieldId: string, options: FieldOption[]) => void;
  /** 设置字段额外属性 */
  setProps: (fieldId: string, props: Record<string, unknown>) => void;
  /** 设置字段加载状态 */
  setLoading: (fieldId: string, loading: boolean) => void;
  /** 重置字段 */
  resetField: (fieldId: string) => void;
}

/**
 * Action 执行器
 * 将引擎的 Action 指令翻译为对表单状态的具体操作
 * 支持 fetchOptions 竞态取消和 loading 状态管理
 */
export class ActionExecutor {
  private context: ActionContext | null = null;
  /** 按 target 字段 ID 跟踪进行中的请求，用于竞态取消 */
  private pendingRequests: Map<string, AbortController> = new Map();

  /**
   * 绑定执行上下文
   */
  setContext(context: ActionContext): void {
    this.context = context;
  }

  /**
   * 批量执行 Actions
   */
  execute(actions: Action[]): void {
    if (!this.context) {
      console.warn('[ActionExecutor] No context bound. Call setContext() first.');
      return;
    }

    for (const action of actions) {
      this.executeSingle(action);
    }
  }

  /**
   * 执行单个 Action
   * 支持从 action 上读取级联元数据（_cascadeDepth 等），传递给 context
   */
  private executeSingle(action: Action): void {
    const ctx = this.context!;

    // 提取级联元数据（由 middleware 附加）
    const cascadeMeta: CascadeMeta | undefined =
      (action as Action & { _cascadeDepth?: number; _touchedFields?: Set<string>; _originField?: string })._cascadeDepth !== undefined
        ? {
            depth: (action as Action & { _cascadeDepth: number })._cascadeDepth,
            touchedFields: (action as Action & { _touchedFields: Set<string> })._touchedFields,
            originField: (action as Action & { _originField: string })._originField,
          }
        : undefined;

    switch (action.type) {
      case 'setValue':
        ctx.setValue(action.target, action.payload, cascadeMeta);
        break;

      case 'setVisible':
        ctx.setVisible(action.target, action.payload as boolean);
        break;

      case 'setDisabled':
        ctx.setDisabled(action.target, action.payload as boolean);
        break;

      case 'setRequired':
        ctx.setRequired(action.target, action.payload as boolean);
        break;

      case 'setOptions':
        ctx.setOptions(action.target, action.payload as FieldOption[]);
        break;

      case 'setProps':
        ctx.setProps(action.target, action.payload as Record<string, unknown>);
        break;

      case 'reset':
        ctx.resetField(action.target);
        break;

      case 'validate':
        // 校验由外部处理
        break;

      case 'fetchOptions':
        // 远程请求：支持竞态取消和 loading 状态
        this.handleFetchOptions(action);
        break;

      default:
        console.warn('[ActionExecutor] Unknown action type:', action.type);
    }
  }

  /**
   * 处理远程选项加载（支持竞态取消 + loading 状态）
   */
  private handleFetchOptions(action: Action): void {
    const { target, payload } = action;
    const config = payload as { url: string; params?: Record<string, unknown> };

    if (!config?.url) {
      console.warn('[ActionExecutor] fetchOptions requires url in payload');
      return;
    }

    if (!this.context) return;

    // 取消同一字段的上一次请求（竞态处理）
    const existingController = this.pendingRequests.get(target);
    if (existingController) {
      existingController.abort();
    }

    // 创建新的 AbortController
    const controller = new AbortController();
    this.pendingRequests.set(target, controller);

    // 设置 loading 状态
    this.context.setLoading(target, true);

    fetch(config.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config.params || {}),
      signal: controller.signal,
    })
      .then((res) => res.json())
      .then((data: FieldOption[]) => {
        // 确认请求未被取消
        if (!controller.signal.aborted) {
          this.context?.setOptions(target, data);
          this.context?.setLoading(target, false);
          this.pendingRequests.delete(target);
        }
      })
      .catch((error) => {
        if (error.name === 'AbortError') {
          // 请求被取消（竞态场景），不处理
          return;
        }
        console.error('[ActionExecutor] fetchOptions failed:', error);
        this.context?.setLoading(target, false);
        this.pendingRequests.delete(target);
      });
  }

  /**
   * 清理所有进行中的请求（表单卸载时调用）
   */
  dispose(): void {
    for (const controller of this.pendingRequests.values()) {
      controller.abort();
    }
    this.pendingRequests.clear();
  }
}
