import { useSelector } from 'react-redux';
import { TraceRecord } from '../engine/types';
import type { RootState } from '../store';

/**
 * 链路追踪 Hook
 * 获取调试追踪记录
 */
export function useDependencyTrace() {
  const records = useSelector((state: RootState) => state.trace.records);
  const enabled = useSelector((state: RootState) => state.trace.enabled);

  return {
    records,
    enabled,
    /** 获取某个字段相关的追踪记录 */
    getFieldTraces: (fieldId: string): TraceRecord[] => {
      return records.filter(
        (r) => r.triggerField === fieldId || r.affectedFields.includes(fieldId)
      );
    },
    /** 获取最近 N 条记录 */
    getRecentTraces: (count: number): TraceRecord[] => {
      return records.slice(-count);
    },
  };
}
