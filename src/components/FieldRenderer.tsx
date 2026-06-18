import React, { memo, useCallback } from 'react';
import { Form, Input, Select, Radio, Checkbox, InputNumber, DatePicker, Switch, Spin } from 'antd';
import { LoadingOutlined } from '@ant-design/icons';
import { useDispatch, useSelector } from 'react-redux';
import { FieldSchema } from '../engine/types';
import { useFieldState } from '../hooks/useFieldState';
import { formActions } from '../store';
import type { RootState } from '../store';

interface FieldRendererProps {
  field: FieldSchema;
  /** 覆盖默认从 Redux 读取的值（用于数组子项） */
  overrideValue?: unknown;
  /** 覆盖默认的 onChange（用于数组子项写入父数组） */
  overrideOnChange?: (value: unknown) => void;
}

/**
 * 单字段渲染器
 * 根据字段类型映射到对应的 Antd 组件
 * 使用 useFieldState 精准订阅，配合 React.memo 避免无关渲染
 * 支持 overrideValue/overrideOnChange 用于数组子项场景
 */
export const FieldRenderer: React.FC<FieldRendererProps> = memo(({ field, overrideValue, overrideOnChange }) => {
  const dispatch = useDispatch();
  const { value: reduxValue, meta } = useFieldState(field.id);
  const loading = useSelector((state: RootState) => state.form.loading[field.id] ?? false);

  // 优先使用注入的 value 和 onChange（数组子项场景）
  const value = overrideValue !== undefined ? overrideValue : reduxValue;

  const handleChange = useCallback(
    (newValue: unknown) => {
      if (overrideOnChange) {
        overrideOnChange(newValue);
      } else {
        dispatch(formActions.setValue({ fieldId: field.id, value: newValue }));
      }
    },
    [dispatch, field.id, overrideOnChange]
  );

  if (!meta.visible) return null;

  const hasError = meta.errors && meta.errors.length > 0;
  const validateStatus = hasError ? 'error' : undefined;
  const help = hasError ? meta.errors![0] : undefined;

  return (
    <Form.Item
      label={field.label}
      required={meta.required}
      validateStatus={validateStatus}
      help={help}
      style={{ marginBottom: 16 }}
    >
      {loading ? (
        <Spin indicator={<LoadingOutlined style={{ fontSize: 18 }} spin />} />
      ) : (
        renderControl(field, value, meta, handleChange)
      )}
    </Form.Item>
  );
});

FieldRenderer.displayName = 'FieldRenderer';

/**
 * 根据字段类型渲染对应的 Antd 控件
 */
function renderControl(
  field: FieldSchema,
  value: unknown,
  meta: ReturnType<typeof useFieldState>['meta'],
  onChange: (value: unknown) => void
) {
  const disabled = meta.disabled;
  const options = meta.options || field.options || [];
  const extraProps = (meta.props || {}) as Record<string, unknown>;

  switch (field.type) {
    case 'input':
      return (
        <Input
          value={(value as string) || ''}
          disabled={disabled}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
          {...extraProps}
        />
      );

    case 'textarea':
      return (
        <Input.TextArea
          value={(value as string) || ''}
          disabled={disabled}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
          rows={4}
          {...extraProps}
        />
      );

    case 'number':
      return (
        <InputNumber
          value={value as number}
          disabled={disabled}
          placeholder={field.placeholder}
          onChange={(val) => onChange(val)}
          style={{ width: '100%' }}
          {...extraProps}
        />
      );

    case 'select':
      return (
        <Select
          value={value as string | string[]}
          disabled={disabled}
          placeholder={field.placeholder || '请选择'}
          onChange={(val) => onChange(val)}
          options={options.map((opt) => ({
            label: opt.label,
            value: opt.value,
            disabled: opt.disabled,
          }))}
          style={{ width: '100%' }}
          allowClear
          {...extraProps}
        />
      );

    case 'radio':
      return (
        <Radio.Group
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          {...extraProps}
        >
          {options.map((opt) => (
            <Radio key={String(opt.value)} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </Radio>
          ))}
        </Radio.Group>
      );

    case 'checkbox':
      return (
        <Checkbox.Group
          value={(value as (string | number | boolean)[]) || []}
          disabled={disabled}
          onChange={(checkedValues) => onChange(checkedValues)}
          options={options.map((opt) => ({
            label: opt.label,
            value: opt.value as string | number,
            disabled: opt.disabled,
          }))}
          {...extraProps}
        />
      );

    case 'date':
      return (
        <DatePicker
          disabled={disabled}
          placeholder={field.placeholder}
          onChange={(_date, dateString) => onChange(dateString)}
          style={{ width: '100%' }}
          {...extraProps}
        />
      );

    case 'switch':
      return (
        <Switch
          checked={!!value}
          disabled={disabled}
          onChange={(checked) => onChange(checked)}
          {...extraProps}
        />
      );

    default:
      return (
        <Input
          value={(value as string) || ''}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        />
      );
  }
}
