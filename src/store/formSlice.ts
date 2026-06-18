import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { FieldMeta, FieldOption } from '../engine/types';

/** 表单 State */
export interface FormSliceState {
  values: Record<string, unknown>;
  fieldMeta: Record<string, FieldMeta>;
  /** 字段 loading 状态（用于 fetchOptions） */
  loading: Record<string, boolean>;
  /** 表单是否已初始化 */
  initialized: boolean;
}

const initialState: FormSliceState = {
  values: {},
  fieldMeta: {},
  loading: {},
  initialized: false,
};

export const formSlice = createSlice({
  name: 'form',
  initialState,
  reducers: {
    /** 初始化表单（设置默认值和初始 Meta） */
    initForm(
      state,
      action: PayloadAction<{
        values: Record<string, unknown>;
        fieldMeta: Record<string, FieldMeta>;
      }>
    ) {
      state.values = action.payload.values;
      state.fieldMeta = action.payload.fieldMeta;
      state.initialized = true;
    },

    /** 设置单个字段值（带差异比较，值未变时跳过） */
    setValue(
      state,
      action: PayloadAction<{ fieldId: string; value: unknown }>
    ) {
      const currentValue = state.values[action.payload.fieldId];
      const newValue = action.payload.value;

      // 值差异比较：基本类型直接比较，对象/数组用 JSON 比较
      if (currentValue === newValue) return;
      if (
        typeof currentValue === 'object' &&
        typeof newValue === 'object' &&
        currentValue !== null &&
        newValue !== null &&
        JSON.stringify(currentValue) === JSON.stringify(newValue)
      ) {
        return;
      }

      state.values[action.payload.fieldId] = newValue;
    },

    /** 批量设置字段值 */
    setValues(state, action: PayloadAction<Record<string, unknown>>) {
      Object.assign(state.values, action.payload);
    },

    /** 设置字段可见性 */
    setVisible(
      state,
      action: PayloadAction<{ fieldId: string; visible: boolean }>
    ) {
      const meta = state.fieldMeta[action.payload.fieldId];
      if (meta) {
        meta.visible = action.payload.visible;
      }
    },

    /** 设置字段禁用状态 */
    setDisabled(
      state,
      action: PayloadAction<{ fieldId: string; disabled: boolean }>
    ) {
      const meta = state.fieldMeta[action.payload.fieldId];
      if (meta) {
        meta.disabled = action.payload.disabled;
      }
    },

    /** 设置字段必填状态 */
    setRequired(
      state,
      action: PayloadAction<{ fieldId: string; required: boolean }>
    ) {
      const meta = state.fieldMeta[action.payload.fieldId];
      if (meta) {
        meta.required = action.payload.required;
      }
    },

    /** 设置字段选项 */
    setOptions(
      state,
      action: PayloadAction<{ fieldId: string; options: FieldOption[] }>
    ) {
      const meta = state.fieldMeta[action.payload.fieldId];
      if (meta) {
        meta.options = action.payload.options;
      }
    },

    /** 设置字段额外 Props */
    setProps(
      state,
      action: PayloadAction<{ fieldId: string; props: Record<string, unknown> }>
    ) {
      const meta = state.fieldMeta[action.payload.fieldId];
      if (meta) {
        meta.props = { ...meta.props, ...action.payload.props };
      }
    },

    /** 设置字段错误信息 */
    setErrors(
      state,
      action: PayloadAction<{ fieldId: string; errors: string[] }>
    ) {
      const meta = state.fieldMeta[action.payload.fieldId];
      if (meta) {
        meta.errors = action.payload.errors;
      }
    },

    /** 设置字段 loading 状态（用于 fetchOptions） */
    setLoading(
      state,
      action: PayloadAction<{ fieldId: string; loading: boolean }>
    ) {
      state.loading[action.payload.fieldId] = action.payload.loading;
    },

    /** 重置单个字段 */
    resetField(
      state,
      action: PayloadAction<{ fieldId: string; defaultValue?: unknown }>
    ) {
      state.values[action.payload.fieldId] = action.payload.defaultValue ?? undefined;
      const meta = state.fieldMeta[action.payload.fieldId];
      if (meta) {
        meta.errors = [];
      }
    },

    /** 重置整个表单 */
    resetForm(
      state,
      action: PayloadAction<{
        values: Record<string, unknown>;
        fieldMeta: Record<string, FieldMeta>;
      }>
    ) {
      state.values = action.payload.values;
      state.fieldMeta = action.payload.fieldMeta;
    },

    /** 批量执行 Meta 更新（用于调度器批量刷新） */
    batchUpdateMeta(
      state,
      action: PayloadAction<
        Array<{
          fieldId: string;
          updates: Partial<FieldMeta>;
        }>
      >
    ) {
      for (const { fieldId, updates } of action.payload) {
        const meta = state.fieldMeta[fieldId];
        if (meta) {
          Object.assign(meta, updates);
        }
      }
    },
  },
});

export const formActions = formSlice.actions;
export default formSlice.reducer;
