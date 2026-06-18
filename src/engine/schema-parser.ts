import { FieldSchema, FieldMeta, FormConfig } from './types';

/**
 * Schema 解析器
 * 从 FormConfig 提取字段默认值和初始 Meta 信息
 */
export class SchemaParser {
  /**
   * 解析字段 Schema，提取初始默认值
   */
  static extractDefaultValues(fields: FieldSchema[]): Record<string, unknown> {
    const values: Record<string, unknown> = {};

    const traverse = (fieldList: FieldSchema[], prefix = '') => {
      for (const field of fieldList) {
        const path = prefix ? `${prefix}.${field.id}` : field.id;

        if (field.type === 'group' && field.children) {
          traverse(field.children, path);
        } else if (field.type === 'array') {
          values[path] = field.defaultValue ?? [];
        } else {
          values[path] = field.defaultValue ?? undefined;
        }
      }
    };

    traverse(fields);
    return values;
  }

  /**
   * 解析字段 Schema，生成初始 FieldMeta
   */
  static extractFieldMeta(fields: FieldSchema[]): Record<string, FieldMeta> {
    const meta: Record<string, FieldMeta> = {};

    const traverse = (fieldList: FieldSchema[], prefix = '') => {
      for (const field of fieldList) {
        const path = prefix ? `${prefix}.${field.id}` : field.id;

        meta[path] = {
          visible: true,
          disabled: false,
          required: field.validation?.some((v) => v.type === 'required') ?? false,
          options: field.options,
          props: field.props ? { ...field.props } : undefined,
        };

        if (field.children) {
          traverse(field.children, field.type === 'group' ? path : '');
        }
      }
    };

    traverse(fields);
    return meta;
  }

  /**
   * 扁平化字段 Schema（用于快速查找）
   */
  static flattenFields(fields: FieldSchema[]): Map<string, FieldSchema> {
    const map = new Map<string, FieldSchema>();

    const traverse = (fieldList: FieldSchema[], prefix = '') => {
      for (const field of fieldList) {
        const path = prefix ? `${prefix}.${field.id}` : field.id;
        map.set(path, field);

        if (field.children) {
          traverse(field.children, field.type === 'group' ? path : '');
        }
      }
    };

    traverse(fields);
    return map;
  }

  /**
   * 验证 FormConfig 合法性
   */
  static validate(config: FormConfig): string[] {
    const errors: string[] = [];
    const fieldIds = new Set<string>();

    // 检查字段 ID 唯一性
    const checkFieldIds = (fields: FieldSchema[], prefix = '') => {
      for (const field of fields) {
        const path = prefix ? `${prefix}.${field.id}` : field.id;
        if (fieldIds.has(path)) {
          errors.push(`Duplicate field ID: ${path}`);
        }
        fieldIds.add(path);

        if (field.children) {
          checkFieldIds(field.children, field.type === 'group' ? path : '');
        }
      }
    };

    checkFieldIds(config.fields);

    // 检查规则引用的字段是否存在（支持 [*] 通配符）
    for (const rule of config.rules) {
      for (const trigger of rule.trigger) {
        // 通配符模式：contacts[*].phone -> 检查去掉 [*] 后的基础路径是否存在
        if (trigger.includes('[*]')) {
          const basePath = trigger.replace(/\[\*\]/g, '[0]');
          if (!this.fieldExists(fieldIds, basePath)) {
            errors.push(`Rule "${rule.id}" references unknown wildcard trigger field: ${trigger}`);
          }
        } else if (!fieldIds.has(trigger)) {
          errors.push(`Rule "${rule.id}" references unknown trigger field: ${trigger}`);
        }
      }
      for (const action of rule.actions) {
        if (action.target.includes('[*]')) {
          const basePath = action.target.replace(/\[\*\]/g, '[0]');
          if (!this.fieldExists(fieldIds, basePath)) {
            errors.push(`Rule "${rule.id}" action targets unknown wildcard field: ${action.target}`);
          }
        } else if (!fieldIds.has(action.target)) {
          errors.push(`Rule "${rule.id}" action targets unknown field: ${action.target}`);
        }
      }
    }

    return errors;
  }

  /**
   * 检查字段路径是否存在（支持 group.child 嵌套路径）
   */
  private static fieldExists(fieldIds: Set<string>, path: string): boolean {
    if (fieldIds.has(path)) return true;
    // 尝试匹配嵌套：groupField.childField
    const parts = path.split('.');
    if (parts.length > 1) {
      // 尝试组合各种前缀
      for (let i = 1; i < parts.length; i++) {
        const prefix = parts.slice(0, i).join('.');
        if (fieldIds.has(prefix)) return true;
      }
    }
    return false;
  }
}
