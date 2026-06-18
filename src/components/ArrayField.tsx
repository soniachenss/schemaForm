import React, { memo, useCallback } from 'react';
import { Button, Space, Card } from 'antd';
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import { useDispatch, useSelector } from 'react-redux';
import { FieldSchema } from '../engine/types';
import { FieldRenderer } from './FieldRenderer';
import { formActions } from '../store';
import type { RootState } from '../store';

interface ArrayFieldProps {
  field: FieldSchema;
}

/**
 * 数组字段组件
 * 支持动态增删行，每行为一组子字段
 */
export const ArrayField: React.FC<ArrayFieldProps> = memo(({ field }) => {
  const dispatch = useDispatch();
  const value = useSelector(
    (state: RootState) => state.form.values[field.id] as unknown[]
  ) || [];

  const handleAdd = useCallback(() => {
    const newItem: Record<string, unknown> = {};
    if (field.children) {
      for (const child of field.children) {
        newItem[child.id] = child.defaultValue ?? undefined;
      }
    }
    dispatch(
      formActions.setValue({
        fieldId: field.id,
        value: [...(value || []), newItem],
      })
    );
  }, [dispatch, field.id, field.children, value]);

  const handleRemove = useCallback((index: number) => {
    const newValue = [...(value || [])];
    newValue.splice(index, 1);
    dispatch(
      formActions.setValue({
        fieldId: field.id,
        value: newValue,
      })
    );
  }, [dispatch, field.id, value]);

  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ marginBottom: 8, fontWeight: 500 }}>{field.label}</div>
      {(value as Record<string, unknown>[]).map((item, index) => (
        <Card
          key={index}
          size="small"
          style={{ marginBottom: 8 }}
          extra={
            <Button
              type="text"
              danger
              size="small"
              icon={<DeleteOutlined />}
              onClick={() => handleRemove(index)}
            />
          }
          title={`#${index + 1}`}
        >
          {field.children?.map((child) => (
            <ArrayItemField
              key={`${field.id}[${index}].${child.id}`}
              parentId={field.id}
              index={index}
              field={child}
            />
          ))}
        </Card>
      ))}
      <Button
        type="dashed"
        onClick={handleAdd}
        block
        icon={<PlusOutlined />}
      >
        添加{field.label}
      </Button>
    </div>
  );
});

ArrayField.displayName = 'ArrayField';

/**
 * 数组子项字段
 * 关键修复：子项值变更必须更新数组结构，而非写入 flat key
 */
const ArrayItemField: React.FC<{
  parentId: string;
  index: number;
  field: FieldSchema;
}> = memo(({ parentId, index, field }) => {
  const dispatch = useDispatch();
  const arrayValue = useSelector(
    (state: RootState) => state.form.values[parentId] as Record<string, unknown>[]
  ) || [];

  const itemValue = arrayValue[index]?.[field.id];

  /**
   * 子项值变更 -> 更新数组中对应行对应字段
   * 这是关键修复点：不再依赖 FieldRenderer 的默认 handleChange
   */
  const handleChange = useCallback((newValue: unknown) => {
    const newArray = [...(arrayValue || [])];
    if (newArray[index]) {
      newArray[index] = { ...newArray[index], [field.id]: newValue };
    } else {
      newArray[index] = { [field.id]: newValue };
    }
    dispatch(
      formActions.setValue({
        fieldId: parentId,
        value: newArray,
      })
    );
  }, [dispatch, parentId, index, field.id, arrayValue]);

  // 复用 FieldRenderer 的渲染逻辑，但注入自定义的 onChange
  const childField: FieldSchema = {
    ...field,
    id: `${parentId}[${index}].${field.id}`,
  };

  return (
    <FieldRenderer
      field={childField}
      overrideValue={itemValue}
      overrideOnChange={handleChange}
    />
  );
});

ArrayItemField.displayName = 'ArrayItemField';
