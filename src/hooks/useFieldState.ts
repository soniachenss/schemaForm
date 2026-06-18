import { useSelector } from 'react-redux';
import { FieldMeta } from '../engine/types';
import type { RootState } from '../store';

/**
 * 浅比较两个 FieldMeta 是否相等
 * 用于 useSelector 的 equalityFn，避免 Immer 产生新引用但值未变时的无效渲染
 */
function metaEqual(a: FieldMeta | undefined, b: FieldMeta | undefined): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.visible === b.visible &&
    a.disabled === b.disabled &&
    a.required === b.required &&
    a.options === b.options &&
    a.props === b.props &&
    a.errors === b.errors
  );
}

/**
 * 值比较 equality 函数
 * 基本类型直接比较，对象/数组浅比较
 */
function valueEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) {
    return a === b;
  }
  const objA = a as Record<string, unknown>;
  const objB = b as Record<string, unknown>;
  const keysA = Object.keys(objA);
  const keysB = Object.keys(objB);
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    if (objA[key] !== objB[key]) return false;
  }
  return true;
}

const defaultMeta: FieldMeta = {
  visible: true,
  disabled: false,
  required: false,
};

/**
 * 单字段状态订阅 Hook
 * 精准订阅单个字段的值和 Meta，避免全量渲染
 * 使用自定义 equality 函数确保引用稳定
 */
export function useFieldState(fieldId: string) {
  const value = useSelector(
    (state: RootState) => state.form.values[fieldId],
    // 基本类型直接比较，对象/数组浅比较
    (a, b) => {
      if (a === b) return true;
      if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) {
        return a === b;
      }
      return valueEqual(a as Record<string, unknown>, b as Record<string, unknown>);
    }
  );

  const meta = useSelector(
    (state: RootState) => state.form.fieldMeta[fieldId],
    metaEqual
  );

  return {
    value,
    meta: meta || defaultMeta,
  };
}
