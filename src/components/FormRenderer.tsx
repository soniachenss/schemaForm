import React, { memo } from 'react';
import { Form } from 'antd';
import { useSelector, useDispatch } from 'react-redux';
import { FieldSchema, FormConfig } from '../engine/types';
import { FieldRenderer } from './FieldRenderer';
import { ArrayField } from './ArrayField';
import { EngineProvider } from './EngineContext';
import { useFormEngine } from '../hooks/useFormEngine';
import type { RootState } from '../store';

interface FormRendererProps {
  config: FormConfig;
  onSubmit?: (values: Record<string, unknown>) => void;
}

/**
 * 表单渲染器
 * 根据 FormConfig 动态渲染表单，支持联动引擎
 * 使用 EngineProvider 隔离每个表单的引擎实例
 */
export const FormRenderer: React.FC<FormRendererProps> = memo(({ config, onSubmit }) => {
  const engineResult = useFormEngine(config);
  const { formId, graph, scheduler, executor } = engineResult;
  const dispatch = useDispatch();
  const initialized = useSelector((state: RootState) => state.form.initialized);

  if (!initialized) {
    return <div>Loading...</div>;
  }

  const layout = config.layout || { type: 'vertical' };
  const labelCol = layout.labelCol ? { span: layout.labelCol } : { span: 6 };
  const wrapperCol = layout.wrapperCol ? { span: layout.wrapperCol } : { span: 18 };

  return (
    <EngineProvider
      value={{
        formId,
        graph,
        scheduler,
        executor,
        config,
        dispatch: dispatch as (action: unknown) => void,
      }}
    >
      <Form
        layout={layout.type === 'inline' ? 'inline' : layout.type}
        labelCol={layout.type === 'horizontal' ? labelCol : undefined}
        wrapperCol={layout.type === 'horizontal' ? wrapperCol : undefined}
      >
        {config.fields.map((field) => (
          <FieldWrapper key={field.id} field={field} />
        ))}
      </Form>
    </EngineProvider>
  );
});

FormRenderer.displayName = 'FormRenderer';

/**
 * 字段包装器 - 处理可见性
 */
const FieldWrapper: React.FC<{ field: FieldSchema }> = memo(({ field }) => {
  const meta = useSelector((state: RootState) => state.form.fieldMeta[field.id]);

  if (!meta?.visible) {
    return null;
  }

  if (field.type === 'array') {
    return <ArrayField field={field} />;
  }

  if (field.type === 'group' && field.children) {
    return (
      <div style={{ border: '1px solid #f0f0f0', padding: 16, marginBottom: 16, borderRadius: 4 }}>
        <h4 style={{ marginBottom: 12 }}>{field.label}</h4>
        {field.children.map((child) => (
          <FieldWrapper key={child.id} field={child} />
        ))}
      </div>
    );
  }

  return <FieldRenderer field={field} />;
});

FieldWrapper.displayName = 'FieldWrapper';
