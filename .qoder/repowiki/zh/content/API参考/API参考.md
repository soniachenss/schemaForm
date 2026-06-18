# API参考

<cite>
**本文引用的文件**
- [src/engine/types.ts](file://src/engine/types.ts)
- [src/engine/index.ts](file://src/engine/index.ts)
- [src/components/FormRenderer.tsx](file://src/components/FormRenderer.tsx)
- [src/components/FieldRenderer.tsx](file://src/components/FieldRenderer.tsx)
- [src/components/ArrayField.tsx](file://src/components/ArrayField.tsx)
- [src/components/FormDebugger.tsx](file://src/components/FormDebugger.tsx)
- [src/hooks/useFormEngine.ts](file://src/hooks/useFormEngine.ts)
- [src/hooks/useFieldState.ts](file://src/hooks/useFieldState.ts)
- [src/hooks/useDependencyTrace.ts](file://src/hooks/useDependencyTrace.ts)
- [src/store/formSlice.ts](file://src/store/formSlice.ts)
- [src/store/traceSlice.ts](file://src/store/traceSlice.ts)
- [src/pages/BasicDemo.tsx](file://src/pages/BasicDemo.tsx)
- [src/pages/QuestionnaireDemo.tsx](file://src/pages/QuestionnaireDemo.tsx)
- [package.json](file://package.json)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件与Hook API](#详细组件与hook-api)
6. [依赖关系分析](#依赖关系分析)
7. [性能考量](#性能考量)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本API参考面向Vibe Coding表单引擎，覆盖以下内容：
- 核心类型定义：FormConfig、FieldSchema、LinkageRule、ValidationRule、FieldOption、FieldType等
- 组件API：FormRenderer、FieldRenderer、ArrayField、FormDebugger
- Hook API：useFormEngine、useFieldState、useDependencyTrace
- 运行时状态与Redux Store结构
- 使用示例与最佳实践

目标是帮助开发者快速理解并集成该表单联动引擎，涵盖从配置到渲染、联动执行、调试追踪的完整流程。

## 项目结构
- 引擎层：类型定义、依赖图、条件求值、调度器、动作执行器、模式解析器
- 组件层：表单渲染器、字段渲染器、数组字段、调试面板
- Hooks层：表单引擎初始化与联动、字段状态订阅、依赖追踪
- Store层：Redux状态管理（表单值与Meta、追踪记录）

```mermaid
graph TB
subgraph "引擎层"
ETypes["类型定义<br/>types.ts"]
EDG["依赖图<br/>dependency-graph.ts"]
ECE["条件求值<br/>condition-evaluator.ts"]
ESC["调度器<br/>scheduler.ts"]
EAE["动作执行器<br/>action-executor.ts"]
ESP["模式解析器<br/>schema-parser.ts"]
end
subgraph "组件层"
FR["FormRenderer<br/>FormRenderer.tsx"]
FLD["FieldRenderer<br/>FieldRenderer.tsx"]
AF["ArrayField<br/>ArrayField.tsx"]
FD["FormDebugger<br/>FormDebugger.tsx"]
end
subgraph "Hooks层"
UFE["useFormEngine<br/>useFormEngine.ts"]
UFS["useFieldState<br/>useFieldState.ts"]
UDT["useDependencyTrace<br/>useDependencyTrace.ts"]
end
subgraph "Store层"
FS["formSlice<br/>formSlice.ts"]
TS["traceSlice<br/>traceSlice.ts"]
end
ETypes --> EDG
ETypes --> ECE
ETypes --> ESC
ETypes --> EAE
ETypes --> ESP
FR --> FLD
FR --> AF
FR --> UFE
FR --> FS
FLD --> UFS
FLD --> FS
AF --> FLD
AF --> FS
FD --> TS
UFE --> EDG
UFE --> ESC
UFE --> EAE
UFE --> ESP
UFE --> FS
UFE --> TS
UDT --> TS
```

图表来源
- [src/engine/types.ts:1-190](file://src/engine/types.ts#L1-L190)
- [src/engine/index.ts:1-8](file://src/engine/index.ts#L1-L8)
- [src/components/FormRenderer.tsx:1-75](file://src/components/FormRenderer.tsx#L1-L75)
- [src/components/FieldRenderer.tsx:1-178](file://src/components/FieldRenderer.tsx#L1-L178)
- [src/components/ArrayField.tsx:1-129](file://src/components/ArrayField.tsx#L1-L129)
- [src/components/FormDebugger.tsx:1-152](file://src/components/FormDebugger.tsx#L1-L152)
- [src/hooks/useFormEngine.ts:1-100](file://src/hooks/useFormEngine.ts#L1-L100)
- [src/hooks/useFieldState.ts:1-29](file://src/hooks/useFieldState.ts#L1-L29)
- [src/hooks/useDependencyTrace.ts:1-28](file://src/hooks/useDependencyTrace.ts#L1-L28)
- [src/store/formSlice.ts:1-160](file://src/store/formSlice.ts#L1-L160)
- [src/store/traceSlice.ts:1-45](file://src/store/traceSlice.ts#L1-L45)

章节来源
- [src/engine/types.ts:1-190](file://src/engine/types.ts#L1-L190)
- [src/engine/index.ts:1-8](file://src/engine/index.ts#L1-L8)
- [src/components/FormRenderer.tsx:1-75](file://src/components/FormRenderer.tsx#L1-L75)
- [src/components/FieldRenderer.tsx:1-178](file://src/components/FieldRenderer.tsx#L1-L178)
- [src/components/ArrayField.tsx:1-129](file://src/components/ArrayField.tsx#L1-L129)
- [src/components/FormDebugger.tsx:1-152](file://src/components/FormDebugger.tsx#L1-L152)
- [src/hooks/useFormEngine.ts:1-100](file://src/hooks/useFormEngine.ts#L1-L100)
- [src/hooks/useFieldState.ts:1-29](file://src/hooks/useFieldState.ts#L1-L29)
- [src/hooks/useDependencyTrace.ts:1-28](file://src/hooks/useDependencyTrace.ts#L1-L28)
- [src/store/formSlice.ts:1-160](file://src/store/formSlice.ts#L1-L160)
- [src/store/traceSlice.ts:1-45](file://src/store/traceSlice.ts#L1-L45)

## 核心组件
- FormRenderer：根据FormConfig动态渲染表单，支持布局、联动规则初始化与字段包装。
- FieldRenderer：按字段类型映射Ant Design控件，订阅字段值与Meta，处理onChange。
- ArrayField：渲染数组字段，支持动态增删子项，每个子项复用FieldRenderer。
- FormDebugger：可视化展示联动链路、字段值与Meta、追踪开关与清空。

章节来源
- [src/components/FormRenderer.tsx:1-75](file://src/components/FormRenderer.tsx#L1-L75)
- [src/components/FieldRenderer.tsx:1-178](file://src/components/FieldRenderer.tsx#L1-L178)
- [src/components/ArrayField.tsx:1-129](file://src/components/ArrayField.tsx#L1-L129)
- [src/components/FormDebugger.tsx:1-152](file://src/components/FormDebugger.tsx#L1-L152)

## 架构总览
下图展示了从配置到渲染、联动执行与调试追踪的关键交互。

```mermaid
sequenceDiagram
participant Dev as "开发者应用"
participant FR as "FormRenderer"
participant UFE as "useFormEngine"
participant DG as "DependencyGraph"
participant SCH as "Scheduler"
participant AE as "ActionExecutor"
participant FS as "Redux formSlice"
participant TS as "Redux traceSlice"
participant FLD as "FieldRenderer/ArrayField"
Dev->>FR : 传入FormConfig
FR->>UFE : 初始化引擎
UFE->>DG : 构建规则依赖图
UFE->>SCH : 创建调度器
UFE->>AE : 创建执行器并注入上下文
UFE->>FS : 初始化values与fieldMeta
UFE->>SCH : 注册dispatcher(AE.execute)
UFE->>TS : 注册引擎实例(可选)
UFE-->>FR : 返回resetForm方法
FR->>FLD : 渲染字段
FLD->>FS : setValue/setMeta等动作
FS-->>SCH : 触发调度
SCH-->>AE : 分发待执行动作
AE-->>FS : 更新values/fieldMeta
AE-->>TS : 记录TraceRecord(可选)
```

图表来源
- [src/components/FormRenderer.tsx:19-42](file://src/components/FormRenderer.tsx#L19-L42)
- [src/hooks/useFormEngine.ts:15-99](file://src/hooks/useFormEngine.ts#L15-L99)
- [src/store/formSlice.ts:18-156](file://src/store/formSlice.ts#L18-L156)
- [src/store/traceSlice.ts:17-44](file://src/store/traceSlice.ts#L17-L44)

## 详细组件与Hook API

### 核心类型定义
- FieldType：字段类型枚举，支持 input、textarea、select、radio、checkbox、number、date、switch、array、group。
- FieldOption：选项定义，包含label、value、disabled。
- FieldSchema：字段配置，包含id、type、label、defaultValue、placeholder、options、props、children、validation。
- ValidationRule：校验规则，包含type、value、message。
- Operator：比较运算符集合，支持 equals、notEquals、gt、gte、lt、lte、includes、notIncludes、in、notIn、isNull、notNull、matches。
- ConditionNode：条件表达式树节点，支持 AndCondition、OrCondition、NotCondition、CompareCondition、ExpressionCondition。
- Action：联动动作，包含type、target、payload。
- LinkageRule：TCA联动规则，包含id、trigger、condition、actions、elseActions、priority、debounce、enabled。
- FormConfig：表单配置，包含id、title、description、fields、rules、layout。
- FieldMeta：字段运行时元信息，包含visible、disabled、required、options、props、errors。
- FormState：表单运行时状态，包含values、fieldMeta。
- TraceRecord：链路追踪记录，包含id、timestamp、triggerField、triggerValue、rule、conditionResult、executedActions、affectedFields、duration。

章节来源
- [src/engine/types.ts:3-190](file://src/engine/types.ts#L3-L190)

### FormRenderer 组件 API
- 属性
  - config: FormConfig —— 表单配置对象
  - onSubmit?: (values: Record<string, unknown>) => void —— 提交回调，接收当前表单值
- 行为
  - 读取Redux中的initialized状态，未初始化时显示加载提示
  - 根据layout配置设置Ant Design Form的布局、标签列宽、控件列宽
  - 遍历fields，通过FieldWrapper进行字段包装渲染
  - 支持数组字段与分组字段的特殊渲染
- 注意事项
  - FieldWrapper会根据字段Meta的visible控制是否渲染
  - 数组字段使用ArrayField组件渲染
  - 分组字段以带边框的卡片形式渲染其子字段

章节来源
- [src/components/FormRenderer.tsx:10-75](file://src/components/FormRenderer.tsx#L10-L75)

### FieldRenderer 组件 API
- 属性
  - field: FieldSchema —— 字段配置
- 行为
  - 使用useFieldState订阅字段值与Meta
  - 将字段值与Meta映射到Ant Design控件
  - onChange统一通过dispatch(formActions.setValue)更新Redux
  - 当存在错误时，Form.Item显示错误状态与第一条错误信息
- 支持的字段类型与对应配置
  - input：支持placeholder、disabled、onChange
  - textarea：支持placeholder、rows、disabled、onChange
  - number：支持placeholder、disabled、onChange、宽度样式
  - select：支持placeholder、disabled、allowClear、options映射
  - radio：支持disabled、onChange、选项映射
  - checkbox：支持disabled、onChange、选项映射
  - date：支持placeholder、disabled、onChange
  - switch：支持disabled、onChange
- 默认回退：未知类型时回退为Input

章节来源
- [src/components/FieldRenderer.tsx:8-178](file://src/components/FieldRenderer.tsx#L8-L178)

### ArrayField 组件 API
- 属性
  - field: FieldSchema —— 数组字段配置，需包含children（子字段Schema）
- 行为
  - 读取数组值，支持添加新子项（子项默认值来自children.defaultValue）
  - 支持删除指定索引的子项
  - 每个子项复用FieldRenderer进行渲染，并通过父级字段id与索引拼接生成唯一子字段id
- 适用场景
  - 多联系人、多设备等需要动态增删的字段组

章节来源
- [src/components/ArrayField.tsx:10-129](file://src/components/ArrayField.tsx#L10-L129)

### FormDebugger 组件 API
- 行为
  - 固定在页面右下角，支持展开/收起
  - 提供追踪开关、清空记录按钮
  - 展示最近N条TraceRecord的时间线，包含触发字段、规则id、影响字段、条件结果、耗时
  - 展示当前表单values与fieldMeta快照
- 适用场景
  - 开发调试联动规则、定位字段状态变化

章节来源
- [src/components/FormDebugger.tsx:16-152](file://src/components/FormDebugger.tsx#L16-L152)

### useFormEngine Hook API
- 参数
  - config: FormConfig —— 表单配置
- 返回
  - resetForm: () => void —— 重置表单至默认值与初始Meta
- 内部流程
  - 验证配置（SchemaParser.validate）
  - 解析默认值与初始Meta（SchemaParser.extractDefaultValues、extractFieldMeta）
  - 初始化Redux状态（formActions.initForm）
  - 构建依赖图（DependencyGraph.build），检测循环依赖
  - 创建调度器与动作执行器，注入ActionContext（setValue、setVisible、setDisabled、setRequired、setOptions、setProps、resetField）
  - 设置调度器dispatcher为executor.execute
  - 注册引擎实例到中间件
  - 初始化时对所有触发字段派发一次setValue以确保初始状态正确
  - 返回resetForm方法，内部重新解析默认值与Meta并重置Redux状态
- 生命周期
  - 在组件卸载时清理调度器

章节来源
- [src/hooks/useFormEngine.ts:15-99](file://src/hooks/useFormEngine.ts#L15-L99)

### useFieldState Hook API
- 参数
  - fieldId: string —— 字段id
- 返回
  - value: unknown —— 字段当前值
  - meta: FieldMeta —— 字段运行时元信息（若Redux中不存在则使用默认值）
- 默认Meta
  - visible: true
  - disabled: false
  - required: false

章节来源
- [src/hooks/useFieldState.ts:9-29](file://src/hooks/useFieldState.ts#L9-L29)

### useDependencyTrace Hook API
- 返回
  - records: TraceRecord[] —— 全部追踪记录
  - enabled: boolean —— 追踪开关
  - getFieldTraces(fieldId: string): TraceRecord[] —— 获取与某字段相关的追踪记录（触发或受影响）
  - getRecentTraces(count: number): TraceRecord[] —— 获取最近N条记录
- 追踪开关
  - 默认在开发环境开启

章节来源
- [src/hooks/useDependencyTrace.ts:9-27](file://src/hooks/useDependencyTrace.ts#L9-L27)

### Redux Store 结构
- formSlice
  - 状态
    - values: Record<string, unknown> —— 字段值映射
    - fieldMeta: Record<string, FieldMeta> —— 字段Meta映射
    - initialized: boolean —— 表单是否已初始化
  - 动作
    - initForm({ values, fieldMeta })
    - setValue({ fieldId, value })
    - setValues(values)
    - setVisible({ fieldId, visible })
    - setDisabled({ fieldId, disabled })
    - setRequired({ fieldId, required })
    - setOptions({ fieldId, options })
    - setProps({ fieldId, props })
    - setErrors({ fieldId, errors })
    - resetField({ fieldId, defaultValue? })
    - resetForm({ values, fieldMeta })
    - batchUpdateMeta(updates[])
- traceSlice
  - 状态
    - records: TraceRecord[]
    - enabled: boolean
    - maxRecords: number
  - 动作
    - addRecord(record)
    - clearRecords()
    - setEnabled(flag)

章节来源
- [src/store/formSlice.ts:4-160](file://src/store/formSlice.ts#L4-L160)
- [src/store/traceSlice.ts:4-45](file://src/store/traceSlice.ts#L4-L45)

## 依赖关系分析
- 组件与Hook的耦合
  - FormRenderer依赖useFormEngine进行引擎初始化；依赖Redux状态渲染字段可见性；依赖FieldRenderer/ArrayField进行具体控件渲染
  - FieldRenderer依赖useFieldState订阅字段状态；通过dispatch更新值
  - ArrayField依赖Redux状态与FieldRenderer渲染子项
  - FormDebugger依赖Redux状态读取追踪记录与开关
- Hook与引擎模块
  - useFormEngine内部依赖DependencyGraph、Scheduler、ActionExecutor、SchemaParser，并通过Redux分发动作
- 类型与导出
  - engine/index.ts导出引擎类与类型，便于外部按需引入

```mermaid
classDiagram
class FormRenderer {
+props config : FormConfig
+props onSubmit(values)
}
class FieldRenderer {
+props field : FieldSchema
}
class ArrayField {
+props field : FieldSchema
}
class FormDebugger {
+toggle tracing
+clear records
}
class useFormEngine {
+resetForm()
}
class useFieldState {
+value
+meta
}
class useDependencyTrace {
+records
+getFieldTraces()
+getRecentTraces()
}
class formSlice {
+initForm()
+setValue()
+setVisible()
+setDisabled()
+setRequired()
+setOptions()
+setProps()
+resetForm()
}
class traceSlice {
+addRecord()
+clearRecords()
+setEnabled()
}
FormRenderer --> useFormEngine : "初始化引擎"
FormRenderer --> FieldRenderer : "渲染字段"
FormRenderer --> ArrayField : "渲染数组"
FieldRenderer --> useFieldState : "订阅字段状态"
ArrayField --> FieldRenderer : "子项渲染"
FormDebugger --> traceSlice : "读取追踪"
useFormEngine --> formSlice : "初始化/更新状态"
useFormEngine --> traceSlice : "注册实例(可选)"
useFieldState --> formSlice : "读取状态"
useDependencyTrace --> traceSlice : "读取状态"
```

图表来源
- [src/components/FormRenderer.tsx:1-75](file://src/components/FormRenderer.tsx#L1-L75)
- [src/components/FieldRenderer.tsx:1-178](file://src/components/FieldRenderer.tsx#L1-L178)
- [src/components/ArrayField.tsx:1-129](file://src/components/ArrayField.tsx#L1-L129)
- [src/components/FormDebugger.tsx:1-152](file://src/components/FormDebugger.tsx#L1-L152)
- [src/hooks/useFormEngine.ts:1-100](file://src/hooks/useFormEngine.ts#L1-L100)
- [src/hooks/useFieldState.ts:1-29](file://src/hooks/useFieldState.ts#L1-L29)
- [src/hooks/useDependencyTrace.ts:1-28](file://src/hooks/useDependencyTrace.ts#L1-L28)
- [src/store/formSlice.ts:1-160](file://src/store/formSlice.ts#L1-L160)
- [src/store/traceSlice.ts:1-45](file://src/store/traceSlice.ts#L1-L45)

## 性能考量
- 渲染优化
  - FormRenderer与FieldRenderer均使用React.memo，减少不必要的重渲染
  - FieldRenderer仅订阅自身字段的值与Meta，避免全量渲染
- 调度与联动
  - Scheduler负责批处理动作，ActionExecutor按规则执行，避免频繁更新
  - 对远程请求型Action可配置debounce，降低网络压力
- 状态管理
  - Redux中batchUpdateMeta支持批量Meta更新，减少多次dispatch带来的重渲染
- 调试成本
  - TraceRecord记录执行耗时与影响字段，便于定位性能瓶颈

[本节为通用指导，无需特定文件来源]

## 故障排查指南
- 表单未渲染
  - 检查useFormEngine是否成功初始化（console输出配置验证错误）
  - 确认Redux中form.initialized为true
- 字段不可见
  - 检查FieldWrapper中字段Meta.visible是否为false
  - 查看FormDebugger中字段Meta标签（隐藏/禁用/必填）
- 联动未生效
  - 确认LinkageRule的trigger字段是否正确
  - 检查ConditionNode的表达式是否符合预期
  - 查看FormDebugger时间线中规则执行结果与耗时
- 循环依赖
  - useFormEngine会在构建依赖图时检测并警告循环依赖
- 追踪记录为空
  - 确认trace.enabled为true，且在开发环境默认开启
  - 操作表单后查看最近记录

章节来源
- [src/hooks/useFormEngine.ts:23-46](file://src/hooks/useFormEngine.ts#L23-L46)
- [src/components/FormDebugger.tsx:16-152](file://src/components/FormDebugger.tsx#L16-L152)
- [src/store/traceSlice.ts:11-15](file://src/store/traceSlice.ts#L11-L15)

## 结论
本API参考系统性梳理了Vibe Coding表单引擎的核心类型、组件与Hook，明确了从配置到渲染、联动执行与调试追踪的完整流程。开发者可基于FormConfig与LinkageRule构建复杂的表单联动场景，借助useFormEngine、useFieldState、useDependencyTrace实现高性能、可观测的表单体验。

[本节为总结，无需特定文件来源]

## 附录

### 使用示例与最佳实践
- 基础联动示例
  - 参考BasicDemo中的用户类型选择触发字段显隐与禁用联动
  - 参考FormRenderer与FormDebugger的组合使用
- 动态问卷示例
  - 参考QuestionnaireDemo中的多类型问卷、复杂条件与数组字段
- 最佳实践
  - 合理拆分字段Schema，避免过深嵌套
  - 为关键字段提供默认值与placeholder
  - 使用FormDebugger进行开发期调试，生产环境关闭追踪
  - 对远程选项加载等动作配置debounce

章节来源
- [src/pages/BasicDemo.tsx:13-150](file://src/pages/BasicDemo.tsx#L13-L150)
- [src/pages/QuestionnaireDemo.tsx:13-298](file://src/pages/QuestionnaireDemo.tsx#L13-L298)
- [src/components/FormRenderer.tsx:19-42](file://src/components/FormRenderer.tsx#L19-L42)
- [src/components/FormDebugger.tsx:16-152](file://src/components/FormDebugger.tsx#L16-L152)

### 依赖版本
- React、React-DOM、React-Redux、Ant Design、Redux Toolkit、路由等

章节来源
- [package.json:10-29](file://package.json#L10-L29)