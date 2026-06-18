import { Action, ActionType } from './types';

type ActionDispatcher = (actions: Action[]) => void;

/**
 * Action 执行优先级
 * setVisible 优先执行（避免对隐藏字段设值），setValue 最后执行
 */
const ACTION_PRIORITY: Record<ActionType, number> = {
  setVisible: 100,
  setDisabled: 90,
  setRequired: 80,
  setProps: 70,
  setOptions: 60,
  validate: 50,
  reset: 40,
  setValue: 10,
  fetchOptions: 5,
};

/**
 * 批量更新调度器
 * 使用 Microtask 合并同一事件循环内的多次 Action 触发
 * 避免级联联动导致的多次渲染
 */
export class Scheduler {
  private pendingActions: Action[] = [];
  private scheduled = false;
  private dispatcher: ActionDispatcher | null = null;
  private debounceTimers: Map<string, ReturnType<typeof setTimeout>> = new Map();

  /**
   * 设置 Action 派发器
   */
  setDispatcher(dispatcher: ActionDispatcher): void {
    this.dispatcher = dispatcher;
  }

  /**
   * 将 Actions 加入待执行队列
   * 同一 Microtask 内的多次调用会被合并
   */
  enqueue(actions: Action[], debounce?: number): void {
    if (debounce && debounce > 0) {
      this.enqueueWithDebounce(actions, debounce);
      return;
    }

    this.pendingActions.push(...actions);

    if (!this.scheduled) {
      this.scheduled = true;
      queueMicrotask(() => this.flush());
    }
  }

  /**
   * 带防抖的入队（用于远程 API 请求型 Action）
   */
  private enqueueWithDebounce(actions: Action[], delay: number): void {
    // 以第一个 action 的 target 作为防抖 key
    const key = actions.map((a) => `${a.type}:${a.target}`).join('|');

    const existingTimer = this.debounceTimers.get(key);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    const timer = setTimeout(() => {
      this.debounceTimers.delete(key);
      this.pendingActions.push(...actions);
      if (!this.scheduled) {
        this.scheduled = true;
        queueMicrotask(() => this.flush());
      }
    }, delay);

    this.debounceTimers.set(key, timer);
  }

  /**
   * 执行所有待处理的 Actions
   * 1. 去重：同一目标字段的同类型 Action，取最后一个
   * 2. 排序：按 Action 优先级排序，setVisible 先于 setValue
   */
  private flush(): void {
    this.scheduled = false;

    if (this.pendingActions.length === 0) return;

    // 去重：同一目标字段的同类型 Action，取最后一个
    const actionMap = new Map<string, Action>();
    for (const action of this.pendingActions) {
      const key = `${action.type}:${action.target}`;
      actionMap.set(key, action);
    }

    // 按优先级排序：setVisible > setDisabled > setValue
    const mergedActions = Array.from(actionMap.values()).sort((a, b) => {
      return (ACTION_PRIORITY[b.type] ?? 0) - (ACTION_PRIORITY[a.type] ?? 0);
    });

    this.pendingActions = [];

    if (this.dispatcher && mergedActions.length > 0) {
      this.dispatcher(mergedActions);
    }
  }

  /**
   * 清空所有待处理任务（用于表单重置）
   */
  clear(): void {
    this.pendingActions = [];
    this.scheduled = false;
    for (const timer of this.debounceTimers.values()) {
      clearTimeout(timer);
    }
    this.debounceTimers.clear();
  }
}
