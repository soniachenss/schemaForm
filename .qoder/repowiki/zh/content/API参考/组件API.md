# 组件API

<cite>
**本文档引用的文件**
- [FormRenderer.tsx](file://src/components/FormRenderer.tsx)
- [FieldRenderer.tsx](file://src/components/FieldRenderer.tsx)
- [ArrayField.tsx](file://src/components/ArrayField.tsx)
- [FormDebugger.tsx](file://src/components/FormDebugger.tsx)
- [types.ts](file://src/engine/types.ts)
- [useFormEngine.ts](file://src/hooks/useFormEngine.ts)
- [useFieldState.ts](file://src/hooks/useFieldState.ts)
- [schema-parser.ts](file://src/engine/schema-parser.ts)
- [formSlice.ts](file://src/store/formSlice.ts)
- [BasicDemo.tsx](file://src/pages/BasicDemo.tsx)
- [package.json](file://package.json)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考量](#性能考量)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本文件面向表单联动引擎的使用者与维护者，系统化梳理表单渲染组件的完整API，重点覆盖以下内容：
- FormRenderer 组件的 props 与行为说明
- FieldRenderer 支持的字段类型及配置项
- ArrayField 的数组字段处理 API
- 组件生命周期、事件回调与状态管理
- 参数校验规则与错误处理机制
- 调试与追踪能力

该引擎基于 TCA（触发-条件-动作）模型，通过依赖图与调度器驱动联动规则，结合 Redux 管理表单状态，实现高性能、可追踪的动态表单体验。

## 项目结构
- 组件层：FormRenderer、FieldRenderer、ArrayField、FormDebugger
- 引擎层：types（类型）、schema-parser（解析）、dependency-graph（依赖图）、scheduler（调度器）、action-executor（动作执行器）
- Hooks 层：useFormEngine、useFieldState
- Store 层：formSlice（表单状态）、traceSlice（追踪状态）
- 页面示例：BasicDemo（基础联动演示）

```mermaid
graph TB
subgraph "组件层"
FR["FormRenderer<br/>表单渲染器"]
FLD["FieldRenderer<br/>单字段渲染器"]
AF["ArrayField<br/>数组字段"]
FD["FormDebugger<br/>调试面板"]
end
subgraph "引擎层"
TP["types.ts<br/>类型定义"]
SP["schema-parser.ts<br/>Schema解析"]
DG["dependency-graph.ts<br/>依赖图"]
SCH["scheduler.ts<br/>调度器"]
AE["action-executor.ts<br/>动作执行器"]
end
subgraph "Hooks"
UFE["useFormEngine.ts<br/>表单引擎Hook"]
UFS["useFieldState.ts<br/>字段状态Hook"]
end
subgraph "Store"
FS["formSlice.ts<br/>表单状态"]
end
FR --> FLD
FR --> AF
FR --> UFE
FR --> FS
FLD --> UFS
FLD --> FS
AF --> FS
FD --> FS
UFE --> SP
UFE --> DG
UFE --> SCH
UFE --> AE
UFE --> FS
SP --> TP
DG --> TP
SCH --> TP
AE --> TP
```

图表来源
- [FormRenderer.tsx:1-75](file://src/components/FormRenderer.tsx#L1-L75)
- [FieldRenderer.tsx:1-178](file://src/components/FieldRenderer.tsx#L1-L178)
- [ArrayField.tsx:1-129](file://src/components/ArrayField.tsx#L1-L129)
- [FormDebugger.tsx:1-152](file://src/components/FormDebugger.tsx#L1-L152)
- [types.ts:1-190](file://src/engine/types.ts#L1-L190)
- [useFormEngine.ts:1-100](file://src/hooks/useFormEngine.ts#L1-L100)
- [useFieldState.ts:1-29](file://src/hooks/useFieldState.ts#L1-L29)
- [schema-parser.ts:1-122](file://src/engine/schema-parser.ts#L1-L122)
- [formSlice.ts:1-160](file://src/store/formSlice.ts#L1-L160)

章节来源
- [FormRenderer.tsx:1-75](file://src/components/FormRenderer.tsx#L1-L75)
- [types.ts:140-175](file://src/engine/types.ts#L140-L175)

## 核心组件
本节聚焦三个关键组件的API与行为。

- FormRenderer
  - 作用：根据 FormConfig 动态渲染表单，支持布局、联动引擎初始化与字段包装。
  - 关键 props
    - config: FormConfig（必填）。包含表单字段定义、联动规则、布局配置等。
    - onSubmit?: (values: Record<string, unknown>) => void（可选）。提交回调，接收当前表单值。
  - 生命周期与行为
    - 初始化：调用 useFormEngine(config) 完成 Schema 校验、默认值与初始 Meta 提取、依赖图构建、调度器与执行器绑定。
    - 渲染：在 Redux 状态 initialized 为 true 后渲染；否则显示加载中。
    - 布局：根据 layout.type 与 labelCol/wrapperCol 计算 Ant Design Form 的布局参数。
    - 可见性：通过 FieldWrapper 读取字段元信息控制渲染或隐藏。
    - 特殊类型：当字段类型为 array 或 group 时，分别交由 ArrayField 或分组容器渲染。
  - 错误处理
    - SchemaParser.validate 在初始化阶段输出配置错误日志。
    - 循环依赖检测：DependencyGraph.detectCycle 输出警告。
  - 性能优化
    - 使用 memo 包装组件，减少不必要的重渲染。
    - 仅在 initialized 后渲染，避免未初始化状态下的渲染开销。

- FieldRenderer
  - 作用：根据字段类型映射到对应 Ant Design 控件，并集成校验状态展示。
  - 关键 props
    - field: FieldSchema（必填）。字段定义，含 id、type、label、placeholder、options、children、validation 等。
  - 渲染策略
    - 读取 useFieldState 获取 value 与 meta（可见、禁用、必填、选项、额外 props、错误列表）。
    - 根据 field.type 分派到具体控件：input、textarea、number、select、radio、checkbox、date、switch。
    - 当 meta.visible 为 false 时不渲染。
    - 校验状态：若 meta.errors 存在，则标记 validateStatus 为 error 并显示第一条错误帮助文本。
  - 事件与状态
    - handleChange 将新值通过 Redux dispatch(formActions.setValue) 写入 store.values。
    - 其他联动动作（如 setVisible/setDisabled/setRequired 等）由 useFormEngine 管理。

- ArrayField
  - 作用：渲染数组字段，支持动态增删行，每行是一组子字段。
  - 关键 props
    - field: FieldSchema（必填，type 必须为 array）。需包含 children 子字段定义。
  - 行管理
    - handleAdd：为数组追加一个新项，子字段使用其 defaultValue 或 undefined。
    - handleRemove：按索引删除数组项。
  - 子项渲染
    - ArrayItemField 为每个数组项复用 FieldRenderer，但将 field.id 改写为 parentId[index].fieldId，以保证独立状态与事件。
  - 状态与事件
    - 通过 Redux dispatch(formActions.setValue) 更新父级数组字段值。
    - 子项 onChange 会局部更新数组某一项的值。

章节来源
- [FormRenderer.tsx:10-75](file://src/components/FormRenderer.tsx#L10-L75)
- [FieldRenderer.tsx:8-178](file://src/components/FieldRenderer.tsx#L8-L178)
- [ArrayField.tsx:10-129](file://src/components/ArrayField.tsx#L10-L129)
- [useFormEngine.ts:15-100](file://src/hooks/useFormEngine.ts#L15-L100)
- [useFieldState.ts:9-29](file://src/hooks/useFieldState.ts#L9-L29)
- [formSlice.ts:18-160](file://src/store/formSlice.ts#L18-L160)

## 架构总览
下图展示了从配置到渲染、联动执行与状态更新的端到端流程。

```mermaid
sequenceDiagram
participant Dev as "开发者"
participant FR as "FormRenderer"
participant UFE as "useFormEngine"
participant SP as "SchemaParser"
participant FS as "Redux : formSlice"
participant FLD as "FieldRenderer"
participant AF as "ArrayField"
participant AE as "ActionExecutor"
participant SCH as "Scheduler"
Dev->>FR : 传入 config
FR->>UFE : 初始化引擎
UFE->>SP : validate(config)
SP-->>UFE : 校验结果
UFE->>SP : extractDefaultValues / extractFieldMeta
UFE->>FS : initForm(values, fieldMeta)
UFE->>AE : setContext(dispatch)
UFE->>SCH : setDispatcher(executor.execute)
UFE-->>FR : 返回 resetForm
FR->>FLD : 渲染字段
FR->>AF : 渲染数组字段
FLD->>FS : setValue(fieldId, value)
FS-->>AE : 触发联动动作
AE->>SCH : 排队执行动作
SCH-->>FS : 批量更新 fieldMeta/values
```

图表来源
- [FormRenderer.tsx:19-42](file://src/components/FormRenderer.tsx#L19-L42)
- [useFormEngine.ts:23-85](file://src/hooks/useFormEngine.ts#L23-L85)
- [schema-parser.ts:11-58](file://src/engine/schema-parser.ts#L11-L58)
- [formSlice.ts:22-154](file://src/store/formSlice.ts#L22-L154)
- [FieldRenderer.tsx:17-45](file://src/components/FieldRenderer.tsx#L17-L45)
- [ArrayField.tsx:18-89](file://src/components/ArrayField.tsx#L18-L89)

## 详细组件分析

### FormRenderer API
- props
  - config: FormConfig
    - id: string（表单标识）
    - title: string（标题）
    - description?: string（描述）
    - fields: FieldSchema[]（字段列表）
    - rules: LinkageRule[]（联动规则）
    - layout?: { type, columns?, labelCol?, wrapperCol? }（布局）
  - onSubmit?: (values) => void（可选）
- 渲染逻辑
  - 读取 Redux 状态 initialized，未初始化时返回加载提示。
  - 根据 layout.type 与 labelCol/wrapperCol 计算 Ant Design Form 的布局参数。
  - 遍历 fields，通过 FieldWrapper 控制可见性与类型分发。
- 生命周期
  - 初始化阶段：useFormEngine 完成 Schema 校验、默认值与初始 Meta 提取、依赖图构建、调度器与执行器绑定。
  - 清理阶段：卸载时清理调度器定时任务。
- 错误处理
  - SchemaParser.validate 输出配置错误。
  - 依赖图循环检测输出警告。
- 使用示例
  - 参考页面 BasicDemo 中的 basicConfig 与 FormRenderer 使用方式。

章节来源
- [FormRenderer.tsx:10-75](file://src/components/FormRenderer.tsx#L10-L75)
- [useFormEngine.ts:15-100](file://src/hooks/useFormEngine.ts#L15-L100)
- [BasicDemo.tsx:13-150](file://src/pages/BasicDemo.tsx#L13-L150)

### FieldRenderer API
- props
  - field: FieldSchema（必填）
- 支持的字段类型与配置
  - input
    - 配置：placeholder、options（不参与）、children（不参与）、validation（可含 required 等）
    - 渲染：Antd Input
  - textarea
    - 配置：placeholder、rows（固定为4）、options（不参与）、children（不参与）
    - 渲染：Antd Input.TextArea
  - number
    - 配置：placeholder、options（不参与）、children（不参与）
    - 渲染：Antd InputNumber（宽度100%）
  - select
    - 配置：placeholder、options（必填，含 label/value/disabled）
    - 渲染：Antd Select（allowClear、宽度100%）
  - radio
    - 配置：options（必填，含 label/value/disabled）
    - 渲染：Antd Radio.Group
  - checkbox
    - 配置：options（必填，含 label/value/disabled）
    - 渲染：Antd Checkbox.Group
  - date
    - 配置：placeholder、options（不参与）、children（不参与）
    - 渲染：Antd DatePicker（宽度100%）
  - switch
    - 配置：placeholder（不参与）、options（不参与）、children（不参与）
    - 渲染：Antd Switch
- 渲染细节
  - 可见性：meta.visible 为 false 时不渲染。
  - 校验状态：存在 meta.errors 时，validateStatus 为 error，并显示第一条错误信息。
  - 事件：handleChange 通过 Redux dispatch(formActions.setValue) 更新值。
- 使用示例
  - 参考 BasicDemo 中的多种字段类型定义与联动规则。

章节来源
- [FieldRenderer.tsx:8-178](file://src/components/FieldRenderer.tsx#L8-L178)
- [types.ts:23-42](file://src/engine/types.ts#L23-L42)
- [BasicDemo.tsx:17-80](file://src/pages/BasicDemo.tsx#L17-L80)

### ArrayField API
- props
  - field: FieldSchema（type 必须为 array，且必须包含 children）
- 行管理
  - 添加：handleAdd 为数组追加一项，子字段使用 defaultValue 或 undefined。
  - 删除：handleRemove 按索引删除数组项。
- 子项渲染
  - ArrayItemField 复用 FieldRenderer，将 field.id 改写为 parentId[index].fieldId，确保独立状态与事件。
- 状态与事件
  - 通过 Redux dispatch(formActions.setValue) 更新父级数组字段值。
  - 子项 onChange 会局部更新数组某一项的值。
- 使用示例
  - 可参考 BasicDemo 中的字段定义与联动规则，结合数组字段进行复杂表单场景设计。

章节来源
- [ArrayField.tsx:10-129](file://src/components/ArrayField.tsx#L10-L129)
- [formSlice.ts:35-46](file://src/store/formSlice.ts#L35-L46)

### 调试与追踪（FormDebugger）
- 功能
  - 展示最近20条联动执行链路（TraceRecord）。
  - 显示字段值与字段 Meta（可见、禁用、必填）。
  - 开关追踪开关与清空记录。
- 数据来源
  - Redux 状态 trace.records、trace.enabled。
  - Redux 状态 form.values、form.fieldMeta。
- 使用建议
  - 在开发阶段开启追踪，定位联动问题；生产环境关闭以减少开销。

章节来源
- [FormDebugger.tsx:16-152](file://src/components/FormDebugger.tsx#L16-L152)

## 依赖关系分析
- 组件耦合
  - FormRenderer 依赖 useFormEngine、Redux store、FieldRenderer、ArrayField。
  - FieldRenderer 依赖 useFieldState、Redux store、Ant Design 组件。
  - ArrayField 依赖 Redux store、FieldRenderer。
  - FormDebugger 依赖 Redux store。
- 外部依赖
  - React、React Redux、Ant Design、Redux Toolkit。
- 类型契约
  - types.ts 定义了 FormConfig、FieldSchema、LinkageRule、Action、FieldMeta 等核心类型，作为各模块间的数据契约。

```mermaid
graph LR
FR["FormRenderer"] --> UFE["useFormEngine"]
FR --> FLD["FieldRenderer"]
FR --> AF["ArrayField"]
FR --> FS["formSlice"]
FLD --> UFS["useFieldState"]
FLD --> FS
AF --> FS
FD["FormDebugger"] --> FS
UFE --> SP["SchemaParser"]
UFE --> DG["DependencyGraph"]
UFE --> SCH["Scheduler"]
UFE --> AE["ActionExecutor"]
UFE --> FS
SP --> TP["types"]
DG --> TP
SCH --> TP
AE --> TP
```

图表来源
- [FormRenderer.tsx:19-42](file://src/components/FormRenderer.tsx#L19-L42)
- [FieldRenderer.tsx:17-45](file://src/components/FieldRenderer.tsx#L17-L45)
- [ArrayField.tsx:18-89](file://src/components/ArrayField.tsx#L18-L89)
- [FormDebugger.tsx:16-152](file://src/components/FormDebugger.tsx#L16-L152)
- [useFormEngine.ts:15-100](file://src/hooks/useFormEngine.ts#L15-L100)
- [useFieldState.ts:9-29](file://src/hooks/useFieldState.ts#L9-L29)
- [schema-parser.ts:11-58](file://src/engine/schema-parser.ts#L11-L58)
- [types.ts:140-175](file://src/engine/types.ts#L140-L175)

## 性能考量
- 渲染优化
  - 使用 memo 包装 FormRenderer、FieldRenderer、ArrayField、ArrayItemField，避免无关渲染。
  - FieldRenderer 通过 useFieldState 精准订阅单字段值与元信息，降低重渲染范围。
- 状态管理
  - Redux Toolkit 的 createSlice 提供不可变更新与批量更新（batchUpdateMeta），减少不必要的订阅更新。
- 调度与联动
  - Scheduler 负责动作队列与去抖，ActionExecutor 执行动作，避免频繁重绘。
- 初始化策略
  - useFormEngine 在初始化完成后一次性触发所有触发字段的初始联动，确保初始状态一致。

章节来源
- [FormRenderer.tsx:19-42](file://src/components/FormRenderer.tsx#L19-L42)
- [FieldRenderer.tsx:17-45](file://src/components/FieldRenderer.tsx#L17-L45)
- [ArrayField.tsx:18-89](file://src/components/ArrayField.tsx#L18-L89)
- [useFieldState.ts:9-29](file://src/hooks/useFieldState.ts#L9-L29)
- [formSlice.ts:138-154](file://src/store/formSlice.ts#L138-L154)
- [useFormEngine.ts:75-85](file://src/hooks/useFormEngine.ts#L75-L85)

## 故障排查指南
- 配置校验失败
  - 现象：控制台输出配置错误日志。
  - 排查：检查字段 id 是否重复、规则引用的字段是否存在。
  - 参考：SchemaParser.validate 的错误收集逻辑。
- 循环依赖
  - 现象：控制台输出循环依赖警告。
  - 排查：检查 LinkageRule 的 trigger 与 actions 是否形成闭环。
  - 参考：DependencyGraph.detectCycle。
- 字段未渲染
  - 现象：字段被隐藏。
  - 排查：确认 fieldMeta.visible 为 true；检查联动规则是否将其设为隐藏。
  - 参考：FieldWrapper 的可见性判断。
- 数组字段异常
  - 现象：新增/删除行无效或子项状态错乱。
  - 排查：确认 field.type 为 array 且包含 children；检查 parentId[index].fieldId 的唯一性。
  - 参考：ArrayItemField 的字段 id 改写逻辑。
- 调试追踪
  - 建议：打开 FormDebugger 的追踪开关，查看最近链路与受影响字段，定位问题规则。

章节来源
- [useFormEngine.ts:23-46](file://src/hooks/useFormEngine.ts#L23-L46)
- [schema-parser.ts:84-121](file://src/engine/schema-parser.ts#L84-L121)
- [FormRenderer.tsx:49-72](file://src/components/FormRenderer.tsx#L49-L72)
- [ArrayField.tsx:100-126](file://src/components/ArrayField.tsx#L100-L126)
- [FormDebugger.tsx:16-152](file://src/components/FormDebugger.tsx#L16-L152)

## 结论
本表单联动引擎以 TCA 模型为核心，结合依赖图与调度器，实现了高扩展、可追踪的动态表单能力。通过明确的类型契约与严格的初始化流程，确保配置正确性与运行稳定性。组件层面采用 React.memo 与精准订阅，有效降低渲染成本。建议在复杂场景中充分利用调试面板与追踪记录，快速定位联动问题。

## 附录

### 字段类型与配置要点
- 支持的字段类型：input、textarea、select、radio、checkbox、number、date、switch、array、group
- 通用配置：id、type、label、defaultValue、placeholder、options、props、children、validation
- 特殊类型
  - array：必须包含 children；默认值为数组。
  - group：children 用于分组渲染，不直接映射到控件。
- 校验规则：validation 支持 required、min、max、pattern、custom 等类型。

章节来源
- [types.ts:3-14](file://src/engine/types.ts#L3-L14)
- [types.ts:23-42](file://src/engine/types.ts#L23-L42)
- [types.ts:37-42](file://src/engine/types.ts#L37-L42)

### 联动规则与动作类型
- 触发字段：trigger 字段集合
- 条件表达式：支持 and/or/not/compare/expression
- 动作类型：setValue、setVisible、setDisabled、setRequired、setOptions、setProps、validate、fetchOptions、reset
- 优先级与防抖：priority、debounce
- 启用开关：enabled

章节来源
- [types.ts:121-138](file://src/engine/types.ts#L121-L138)
- [types.ts:100-111](file://src/engine/types.ts#L100-L111)
- [types.ts:62-96](file://src/engine/types.ts#L62-L96)

### 使用示例与最佳实践
- 基础联动示例：参考 BasicDemo，包含用户类型选择、企业规模与行业组合、开关显隐等场景。
- 最佳实践
  - 为每个字段提供唯一的 id，避免 SchemaParser 校验失败。
  - 合理使用 group 与 array 组织复杂表单结构。
  - 在开发阶段开启 FormDebugger，便于定位联动问题。
  - 对远程数据源（如 fetchOptions）使用 debounce 降低请求频率。

章节来源
- [BasicDemo.tsx:13-150](file://src/pages/BasicDemo.tsx#L13-L150)
- [FormDebugger.tsx:16-152](file://src/components/FormDebugger.tsx#L16-L152)