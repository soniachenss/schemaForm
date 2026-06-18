import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { TraceRecord } from '../engine/types';

/** 调试追踪 State */
export interface TraceSliceState {
  records: TraceRecord[];
  enabled: boolean;
  maxRecords: number;
}

const initialState: TraceSliceState = {
  records: [],
  enabled: process.env.NODE_ENV === 'development',
  maxRecords: 100,
};

export const traceSlice = createSlice({
  name: 'trace',
  initialState,
  reducers: {
    /** 添加追踪记录 */
    addRecord(state, action: PayloadAction<TraceRecord>) {
      if (!state.enabled) return;
      state.records.push(action.payload);
      // 保持最大记录数限制
      if (state.records.length > state.maxRecords) {
        state.records = state.records.slice(-state.maxRecords);
      }
    },

    /** 清空追踪记录 */
    clearRecords(state) {
      state.records = [];
    },

    /** 开关追踪 */
    setEnabled(state, action: PayloadAction<boolean>) {
      state.enabled = action.payload;
    },
  },
});

export const traceActions = traceSlice.actions;
export default traceSlice.reducer;
