// ==================== 字段 Schema 定义 ====================

/** 支持的字段类型 */
export type FieldType =
  | 'input'
  | 'textarea'
  | 'select'
  | 'radio'
  | 'checkbox'
  | 'number'
  | 'date'
  | 'switch'
  | 'array'
  | 'group';

/** 选项定义 */
export interface FieldOption {
  label: string;
  value: string | number | boolean;
  disabled?: boolean;
}

/** 字段 Schema */
export interface FieldSchema {
  id: string;
  type: FieldType;
  label: string;
  defaultValue?: unknown;
  placeholder?: string;
  options?: FieldOption[];
  props?: Record<string, unknown>;
  children?: FieldSchema[];
  /** 校验规则 */
  validation?: ValidationRule[];
}

/** 校验规则 */
export interface ValidationRule {
  type: 'required' | 'min' | 'max' | 'pattern' | 'custom';
  value?: unknown;
  message: string;
}

// ==================== TCA 规则定义 ====================

/** 比较操作符 */
export type Operator =
  | 'equals'
  | 'notEquals'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'includes'
  | 'notIncludes'
  | 'in'
  | 'notIn'
  | 'isNull'
  | 'notNull'
  | 'matches';

/** 条件表达式树节点（递归结构） */
export type ConditionNode =
  | AndCondition
  | OrCondition
  | NotCondition
  | CompareCondition
  | ExpressionCondition;

export interface AndCondition {
  type: 'and';
  children: ConditionNode[];
}

export interface OrCondition {
  type: 'or';
  children: ConditionNode[];
}

export interface NotCondition {
  type: 'not';
  child: ConditionNode;
}

export interface CompareCondition {
  type: 'compare';
  field: string;
  operator: Operator;
  value: unknown;
}

export interface ExpressionCondition {
  type: 'expression';
  /** 自定义表达式，如 "fieldA + fieldB > 100" */
  expr: string;
}

// ==================== Action 定义 ====================

/** Action 类型 */
export type ActionType =
  | 'setValue'
  | 'setVisible'
  | 'setDisabled'
  | 'setRequired'
  | 'setOptions'
  | 'setProps'
  | 'validate'
  | 'fetchOptions'
  | 'reset';

/** 联动 Action */
export interface Action {
  type: ActionType;
  target: string;
  payload?: unknown;
}

// ==================== 联动规则 ====================

/** TCA 联动规则 */
export interface LinkageRule {
  id: string;
  /** 触发字段 ID 列表 */
  trigger: string[];
  /** 条件表达式树 */
  condition: ConditionNode;
  /** 满足条件时执行的动作 */
  actions: Action[];
  /** 不满足条件时执行的动作 */
  elseActions?: Action[];
  /** 优先级（数值越大优先级越高） */
  priority?: number;
  /** 防抖延迟（ms），用于远程请求型 Action */
  debounce?: number;
  /** 是否启用 */
  enabled?: boolean;
}

// ==================== 表单配置 ====================

/** 完整的表单 JSON 配置 */
export interface FormConfig {
  id: string;
  title: string;
  description?: string;
  fields: FieldSchema[];
  rules: LinkageRule[];
  /** 布局配置 */
  layout?: {
    type: 'vertical' | 'horizontal' | 'inline';
    columns?: number;
    labelCol?: number;
    wrapperCol?: number;
  };
}

// ==================== 运行时状态 ====================

/** 字段元信息（运行时状态） */
export interface FieldMeta {
  visible: boolean;
  disabled: boolean;
  required: boolean;
  options?: FieldOption[];
  props?: Record<string, unknown>;
  errors?: string[];
}

/** 表单运行时状态 */
export interface FormState {
  values: Record<string, unknown>;
  fieldMeta: Record<string, FieldMeta>;
}

// ==================== 联动上下文 ====================

/** 联动执行上下文 - 用于追踪级联深度和防止循环 */
export interface LinkageContext {
  /** 当前级联深度 */
  depth: number;
  /** 最大允许深度 */
  maxDepth: number;
  /** 当前级联链中已触发的字段（用于检测重复触发） */
  touchedFields: Set<string>;
  /** 原始触发字段 */
  originField: string;
}

/** 默认联动上下文 */
export const DEFAULT_LINKAGE_CONTEXT: LinkageContext = {
  depth: 0,
  maxDepth: 10,
  touchedFields: new Set(),
  originField: '',
};

// ==================== 追踪与调试 ====================

/** 链路追踪记录 */
export interface TraceRecord {
  id: string;
  timestamp: number;
  triggerField: string;
  triggerValue: unknown;
  rule: LinkageRule;
  conditionResult: boolean;
  executedActions: Action[];
  affectedFields: string[];
  duration: number;
  /** 级联深度 */
  cascadeDepth?: number;
}
