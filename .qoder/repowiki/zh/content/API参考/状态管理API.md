# 状态管理API

<cite>
**本文档引用的文件**
- [src/store/formSlice.ts](file://src/store/formSlice.ts)
- [src/store/traceSlice.ts](file://src/store/traceSlice.ts)
- [src/store/middleware.ts](file://src/store/middleware.ts)
- [src/store/index.ts](file://src/store/index.ts)
- [src/engine/types.ts](file://src/engine/types.ts)
- [src/hooks/useFormEngine.ts](file://src/hooks/useFormEngine.ts)
- [src/hooks/useFieldState.ts](file://src/hooks/useFieldState.ts)
- [src/hooks/useDependencyTrace.ts](file://src/hooks/useDependencyTrace.ts)
- [src/components/FormRenderer.tsx](file://src/components/FormRenderer.tsx)
- [src/components/FormDebugger.tsx](file://src/components/FormDebugger.tsx)
- [src/pages/BasicDemo.tsx](file://src/pages/BasicDemo.tsx)
- [package.json](file://package.json)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖分析](#依赖分析)
7. [性能考虑](#性能考虑)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本项目基于 Redux Toolkit 实现了一个可扩展的表单联动引擎，采用 TCA（Trigger-Condition-Action）模型，结合依赖图与调度器，实现字段间联动逻辑的声明式配置与高效执行。状态管理包含两个核心 Slice：表单状态 Slice 和调试追踪 Slice；并通过自定义中间件将联动逻辑注入到 Redux 流程中。同时提供了完善的 Hooks 与调试组件，帮助开发者进行状态订阅、联动调试与性能优化。

## 项目结构
- store 层：集中管理 Redux 状态与中间件
  - formSlice.ts：表单状态与字段元数据的 Reducer 与 Actions
  - traceSlice.ts：调试追踪状态与 Actions
  - middleware.ts：自定义联动中间件，连接联动引擎与 Redux
  - index.ts：Redux Store 的配置与导出
- engine 层：联动引擎核心逻辑
  - types.ts：TCA 规则、字段元数据、追踪记录等类型定义
  - dependency-graph.ts、scheduler.ts、action-executor.ts、condition-evaluator.ts、schema-parser.ts：联动引擎各模块
- hooks 层：React Hooks，封装状态订阅与联动引擎初始化
  - useFormEngine.ts：初始化联动引擎、构建依赖图、绑定调度器
  - useFieldState.ts：单字段状态订阅
  - useDependencyTrace.ts：追踪记录订阅
- components 层：UI 组件
  - FormRenderer.tsx：根据配置动态渲染表单
  - FormDebugger.tsx：联动调试面板
- pages 层：示例页面
  - BasicDemo.tsx：基础联动演示

```mermaid
graph TB
subgraph "应用层"
FR["FormRenderer<br/>渲染表单"]
FD["FormDebugger<br/>调试面板"]
DEMO["BasicDemo<br/>示例配置"]
end
subgraph "Hooks 层"
UFE["useFormEngine<br/>初始化引擎"]
UFS["useFieldState<br/>字段订阅"]
UDT["useDependencyTrace<br/>追踪订阅"]
end
subgraph "Store 层"
ST["store/index.ts<br/>Redux Store"]
FS["formSlice.ts<br/>表单状态"]
TS["traceSlice.ts<br/>追踪状态"]
MW["middleware.ts<br/>联动中间件"]
end
subgraph "引擎层"
DT["engine/types.ts<br/>类型定义"]
end
DEMO --> FR
FR --> UFE
UFE --> ST
ST --> FS
ST --> TS
ST --> MW
MW --> DT
UFS --> ST
UDT --> ST
FD --> ST
```

图表来源
- [src/store/index.ts:1-23](file://src/store/index.ts#L1-L23)
- [src/store/formSlice.ts:1-160](file://src/store/formSlice.ts#L1-L160)
- [src/store/traceSlice.ts:1-45](file://src/store/traceSlice.ts#L1-L45)
- [src/store/middleware.ts:1-117](file://src/store/middleware.ts#L1-L117)
- [src/engine/types.ts:1-190](file://src/engine/types.ts#L1-L190)
- [src/hooks/useFormEngine.ts:1-100](file://src/hooks/useFormEngine.ts#L1-L100)
- [src/hooks/useFieldState.ts:1-29](file://src/hooks/useFieldState.ts#L1-L29)
- [src/hooks/useDependencyTrace.ts:1-28](file://src/hooks/useDependencyTrace.ts#L1-L28)
- [src/components/FormRenderer.tsx:1-75](file://src/components/FormRenderer.tsx#L1-L75)
- [src/components/FormDebugger.tsx:1-152](file://src/components/FormDebugger.tsx#L1-L152)
- [src/pages/BasicDemo.tsx:1-174](file://src/pages/BasicDemo.tsx#L1-L174)

章节来源
- [src/store/index.ts:1-23](file://src/store/index.ts#L1-L23)
- [src/store/formSlice.ts:1-160](file://src/store/formSlice.ts#L1-L160)
- [src/store/traceSlice.ts:1-45](file://src/store/traceSlice.ts#L1-L45)
- [src/store/middleware.ts:1-117](file://src/store/middleware.ts#L1-L117)
- [src/engine/types.ts:1-190](file://src/engine/types.ts#L1-L190)
- [src/hooks/useFormEngine.ts:1-100](file://src/hooks/useFormEngine.ts#L1-L100)
- [src/hooks/useFieldState.ts:1-29](file://src/hooks/useFieldState.ts#L1-L29)
- [src/hooks/useDependencyTrace.ts:1-28](file://src/hooks/useDependencyTrace.ts#L1-L28)
- [src/components/FormRenderer.tsx:1-75](file://src/components/FormRenderer.tsx#L1-L75)
- [src/components/FormDebugger.tsx:1-152](file://src/components/FormDebugger.tsx#L1-L152)
- [src/pages/BasicDemo.tsx:1-174](file://src/pages/BasicDemo.tsx#L1-L174)

## 核心组件
- Redux Store：集中管理 form 与 trace 两个 Slice，并注册自定义联动中间件
- formSlice：管理表单值与字段元数据（可见性、禁用、必填、选项、额外属性、错误信息），提供初始化、批量更新、重置等操作
- traceSlice：管理调试追踪记录，支持开关追踪、清空记录、限制最大记录数
- linkageMiddleware：监听 form/setValue 动作，触发依赖图查找、条件求值、动作入队与追踪记录写入
- useFormEngine：初始化联动引擎，解析配置、构建依赖图、绑定调度器与执行上下文，将引擎实例注入中间件
- Hooks：useFieldState 与 useDependencyTrace 提供精准订阅与追踪查询能力

章节来源
- [src/store/index.ts:1-23](file://src/store/index.ts#L1-L23)
- [src/store/formSlice.ts:1-160](file://src/store/formSlice.ts#L1-L160)
- [src/store/traceSlice.ts:1-45](file://src/store/traceSlice.ts#L1-L45)
- [src/store/middleware.ts:1-117](file://src/store/middleware.ts#L1-L117)
- [src/hooks/useFormEngine.ts:1-100](file://src/hooks/useFormEngine.ts#L1-L100)
- [src/hooks/useFieldState.ts:1-29](file://src/hooks/useFieldState.ts#L1-L29)
- [src/hooks/useDependencyTrace.ts:1-28](file://src/hooks/useDependencyTrace.ts#L1-L28)

## 架构总览
下图展示了从用户交互到状态更新与联动执行的端到端流程，包括 Redux Store、中间件、联动引擎与 UI 组件之间的交互。

```mermaid
sequenceDiagram
participant UI as "表单组件"
participant Store as "Redux Store"
participant MW as "联动中间件"
participant DG as "依赖图"
participant SCH as "调度器"
participant EX as "动作执行器"
participant FS as "formSlice"
participant TS as "traceSlice"
UI->>Store : "dispatch(formActions.setValue)"
Store->>MW : "拦截 form/setValue"
MW->>DG : "getAffectedRules(fieldId)"
DG-->>MW : "返回受影响规则列表"
MW->>MW : "evaluateCondition(condition, values)"
MW->>SCH : "enqueue(actions, debounce)"
SCH->>EX : "execute(actions)"
EX->>FS : "派发对应字段更新动作"
FS-->>Store : "更新 values/fieldMeta"
MW->>TS : "traceActions.addRecord(record)"
TS-->>Store : "写入追踪记录"
Store-->>UI : "状态变更通知"
```

图表来源
- [src/store/middleware.ts:38-117](file://src/store/middleware.ts#L38-L117)
- [src/store/formSlice.ts:18-156](file://src/store/formSlice.ts#L18-L156)
- [src/store/traceSlice.ts:17-41](file://src/store/traceSlice.ts#L17-L41)
- [src/hooks/useFormEngine.ts:37-72](file://src/hooks/useFormEngine.ts#L37-L72)

## 详细组件分析

### formSlice：表单状态与操作
- 状态结构
  - values：字段值映射
  - fieldMeta：字段元数据映射（可见性、禁用、必填、选项、额外属性、错误信息）
  - initialized：表单是否已初始化
- 主要操作
  - initForm：初始化表单值与字段元数据，并标记初始化完成
  - setValue/setValues：设置单个或批量字段值
  - setVisible/setDisabled/setRequired/setOptions/setProps：设置字段元数据
  - setErrors：设置字段错误信息
  - resetField/resetForm：重置单个字段或整个表单
  - batchUpdateMeta：批量更新字段元数据（用于调度器批量刷新）

```mermaid
classDiagram
class FormSliceState {
+values : Record~string, unknown~
+fieldMeta : Record~string, FieldMeta~
+initialized : boolean
}
class FieldMeta {
+visible : boolean
+disabled : boolean
+required : boolean
+options? : FieldOption[]
+props? : Record~string, unknown~
+errors? : string[]
}
class FormActions {
+initForm(values, fieldMeta)
+setValue(fieldId, value)
+setValues(map)
+setVisible(fieldId, visible)
+setDisabled(fieldId, disabled)
+setRequired(fieldId, required)
+setOptions(fieldId, options)
+setProps(fieldId, props)
+setErrors(fieldId, errors)
+resetField(fieldId, defaultValue?)
+resetForm(values, fieldMeta)
+batchUpdateMeta(updates[])
}
FormSliceState --> FieldMeta : "包含"
FormActions --> FormSliceState : "更新"
```

图表来源
- [src/store/formSlice.ts:4-16](file://src/store/formSlice.ts#L4-L16)
- [src/store/formSlice.ts:18-156](file://src/store/formSlice.ts#L18-L156)
- [src/engine/types.ts:160-168](file://src/engine/types.ts#L160-L168)

章节来源
- [src/store/formSlice.ts:1-160](file://src/store/formSlice.ts#L1-L160)
- [src/engine/types.ts:160-168](file://src/engine/types.ts#L160-L168)

### traceSlice：调试追踪与操作
- 状态结构
  - records：追踪记录数组
  - enabled：是否启用追踪
  - maxRecords：最大记录数限制
- 主要操作
  - addRecord：添加一条追踪记录（受 enabled 控制，超出上限自动截断）
  - clearRecords：清空所有记录
  - setEnabled：切换追踪开关

```mermaid
classDiagram
class TraceSliceState {
+records : TraceRecord[]
+enabled : boolean
+maxRecords : number
}
class TraceActions {
+addRecord(record)
+clearRecords()
+setEnabled(enabled)
}
class TraceRecord {
+id : string
+timestamp : number
+triggerField : string
+triggerValue : unknown
+rule : LinkageRule
+conditionResult : boolean
+executedActions : Action[]
+affectedFields : string[]
+duration : number
}
TraceSliceState --> TraceRecord : "包含"
TraceActions --> TraceSliceState : "更新"
```

图表来源
- [src/store/traceSlice.ts:4-15](file://src/store/traceSlice.ts#L4-L15)
- [src/store/traceSlice.ts:17-41](file://src/store/traceSlice.ts#L17-L41)
- [src/engine/types.ts:178-189](file://src/engine/types.ts#L178-L189)

章节来源
- [src/store/traceSlice.ts:1-45](file://src/store/traceSlice.ts#L1-L45)
- [src/engine/types.ts:178-189](file://src/engine/types.ts#L178-L189)

### linkageMiddleware：联动中间件与自定义扩展
- 作用机制
  - 监听 form/setValue 动作，触发依赖图查找与条件求值
  - 将满足条件的动作入队调度器，统一执行
  - 在启用追踪时记录执行链路与耗时
- 关键流程
  - handleFieldChange：根据触发字段查找受影响规则
  - processRule：求值条件表达式，选择执行 actions 或 elseActions
  - setEngineInstances：由 useFormEngine 注入依赖图、调度器与执行器实例
- 自定义扩展
  - 可通过 setEngineInstances 注入自定义依赖图/调度器/执行器
  - 可在中间件中增加新的动作监听与处理逻辑
  - 可扩展追踪记录内容或输出格式

```mermaid
flowchart TD
Start(["接收 form/setValue"]) --> GetAffected["依赖图查找受影响规则"]
GetAffected --> HasRules{"是否有规则?"}
HasRules --> |否| End(["结束"])
HasRules --> |是| Eval["条件求值"]
Eval --> Choose{"条件结果"}
Choose --> |满足| Enqueue["入队 actions"]
Choose --> |不满足| ElseEnqueue["入队 elseActions"]
Enqueue --> Trace["记录追踪(可选)"]
ElseEnqueue --> Trace
Trace --> End
```

图表来源
- [src/store/middleware.ts:38-117](file://src/store/middleware.ts#L38-L117)

章节来源
- [src/store/middleware.ts:1-117](file://src/store/middleware.ts#L1-L117)

### Hooks：状态订阅与联动初始化
- useFormEngine
  - 校验配置、提取默认值与字段元数据、初始化表单
  - 构建依赖图并检测循环依赖
  - 创建调度器与执行器，绑定执行上下文到 Redux dispatch
  - 注入引擎实例到中间件，延迟触发所有触发字段以确保初始状态正确
  - 导出 resetForm 方法重置表单
- useFieldState
  - 精准订阅单个字段的值与元数据，避免全量渲染
- useDependencyTrace
  - 订阅追踪记录与追踪开关
  - 提供按字段过滤与最近 N 条记录查询

```mermaid
sequenceDiagram
participant Hook as "useFormEngine"
participant Parser as "SchemaParser"
participant Graph as "DependencyGraph"
participant Sch as "Scheduler"
participant Exec as "ActionExecutor"
participant Store as "Redux Store"
Hook->>Parser : "validate(config)"
Hook->>Parser : "extractDefaultValues(fields)"
Hook->>Parser : "extractFieldMeta(fields)"
Hook->>Store : "dispatch(initForm)"
Hook->>Graph : "build(rules)"
Hook->>Sch : "new Scheduler()"
Hook->>Exec : "new ActionExecutor()"
Exec->>Store : "setContext(dispatch)"
Sch->>Exec : "setDispatcher(execute)"
Hook->>Middleware : "setEngineInstances(Graph,Sch,Exec)"
Hook->>Store : "dispatch(trigger fields)"
```

图表来源
- [src/hooks/useFormEngine.ts:15-99](file://src/hooks/useFormEngine.ts#L15-L99)
- [src/store/middleware.ts:24-32](file://src/store/middleware.ts#L24-L32)

章节来源
- [src/hooks/useFormEngine.ts:1-100](file://src/hooks/useFormEngine.ts#L1-L100)
- [src/hooks/useFieldState.ts:1-29](file://src/hooks/useFieldState.ts#L1-L29)
- [src/hooks/useDependencyTrace.ts:1-28](file://src/hooks/useDependencyTrace.ts#L1-L28)

### 组件：表单渲染与调试
- FormRenderer
  - 根据 FormConfig 动态渲染表单字段，支持分组与数组字段
  - 通过 useSelector 订阅字段可见性，实现联动显隐
  - 使用 useFormEngine 初始化引擎并暴露 resetForm
- FormDebugger
  - 固定悬浮面板，展示追踪记录、字段值与字段 Meta
  - 支持开启/关闭追踪、清空记录、折叠面板
  - 提供按字段过滤与最近记录查询

章节来源
- [src/components/FormRenderer.tsx:1-75](file://src/components/FormRenderer.tsx#L1-L75)
- [src/components/FormDebugger.tsx:1-152](file://src/components/FormDebugger.tsx#L1-L152)

## 依赖分析
- 外部依赖
  - @reduxjs/toolkit：Redux 状态管理与工具
  - react-redux：React 与 Redux 的绑定
  - antd：UI 组件库
- 内部依赖
  - engine/types.ts：类型定义贯穿引擎与 Store
  - store/index.ts：集中注册中间件与导出类型
  - hooks 与 components：通过 Store 与引擎交互

```mermaid
graph LR
RTK["@reduxjs/toolkit"] --> Store["store/index.ts"]
RR["react-redux"] --> Hooks["hooks/*"]
AntD["antd"] --> Components["components/*"]
Types["engine/types.ts"] --> Store
Types --> Hooks
Types --> Components
Store --> Hooks
Store --> Components
```

图表来源
- [package.json:10-16](file://package.json#L10-L16)
- [src/store/index.ts:1-23](file://src/store/index.ts#L1-L23)
- [src/engine/types.ts:1-190](file://src/engine/types.ts#L1-L190)

章节来源
- [package.json:1-31](file://package.json#L1-L31)
- [src/store/index.ts:1-23](file://src/store/index.ts#L1-L23)
- [src/engine/types.ts:1-190](file://src/engine/types.ts#L1-L190)

## 性能考虑
- 中间件串行处理：联动中间件在每次 setValue 时串行执行依赖图查找、条件求值与动作入队，避免并发冲突
- 调度器批处理：通过调度器统一执行动作，减少多次 dispatch 带来的重复渲染
- 追踪记录上限：traceSlice 限制最大记录数，防止内存膨胀
- 精准订阅：useFieldState 仅订阅单字段，避免全量渲染
- 防抖策略：LinkageRule 支持 debounce，适合远程请求类动作
- 初始化优化：useFormEngine 在初始化时一次性触发所有触发字段，确保初始状态一致

## 故障排查指南
- 联动未生效
  - 检查是否调用了 useFormEngine 并成功注入引擎实例
  - 确认中间件已注册到 Store
  - 查看 FormDebugger 的追踪记录，确认规则被命中
- 循环依赖
  - useFormEngine 会在构建依赖图后检测循环依赖并打印警告
- 追踪记录为空
  - 确认 trace.enabled 为 true
  - 确认执行了 setValue 动作
- 性能问题
  - 合理设置 LinkageRule.debounce
  - 减少不必要的字段可见性切换
  - 使用 useFieldState 替代全量 useSelector

章节来源
- [src/hooks/useFormEngine.ts:42-45](file://src/hooks/useFormEngine.ts#L42-L45)
- [src/store/middleware.ts:38-117](file://src/store/middleware.ts#L38-L117)
- [src/store/traceSlice.ts:11-15](file://src/store/traceSlice.ts#L11-L15)

## 结论
该状态管理方案通过 Redux Toolkit 与自定义联动中间件，实现了声明式的表单联动与高效的执行调度。formSlice 与 traceSlice 提供了清晰的状态结构与丰富的操作接口，配合 Hooks 与调试组件，能够快速定位问题并优化性能。建议在复杂场景中合理使用防抖与批处理，避免过度渲染与重复计算。

## 附录

### 状态订阅、更新与同步 API
- 订阅
  - useFieldState(fieldId)：订阅单字段值与元数据
  - useDependencyTrace()：订阅追踪记录与追踪开关
- 更新
  - dispatch(formActions.setValue({ fieldId, value }))
  - dispatch(formActions.setVisible({ fieldId, visible }))
  - dispatch(formActions.setDisabled({ fieldId, disabled }))
  - dispatch(formActions.setRequired({ fieldId, required }))
  - dispatch(formActions.setOptions({ fieldId, options }))
  - dispatch(formActions.setProps({ fieldId, props }))
  - dispatch(formActions.setErrors({ fieldId, errors }))
  - dispatch(formActions.batchUpdateMeta([{ fieldId, updates }]))
  - dispatch(formActions.resetField({ fieldId, defaultValue? }))
  - dispatch(formActions.resetForm({ values, fieldMeta }))
- 同步
  - useFormEngine 返回 resetForm 方法，用于重置表单至默认值与元数据

章节来源
- [src/hooks/useFieldState.ts:9-22](file://src/hooks/useFieldState.ts#L9-L22)
- [src/hooks/useDependencyTrace.ts:9-27](file://src/hooks/useDependencyTrace.ts#L9-L27)
- [src/store/formSlice.ts:18-156](file://src/store/formSlice.ts#L18-L156)
- [src/hooks/useFormEngine.ts:92-99](file://src/hooks/useFormEngine.ts#L92-L99)

### 状态持久化、重置与恢复
- 持久化
  - 可通过 Redux DevTools 或自定义中间件在每次状态变更时写入持久化存储
- 重置
  - resetForm：重置为默认值与元数据
  - resetField：重置单个字段值并清除错误
- 恢复
  - 通过持久化存储读取历史状态并重新初始化表单

章节来源
- [src/hooks/useFormEngine.ts:92-99](file://src/hooks/useFormEngine.ts#L92-L99)
- [src/store/formSlice.ts:114-136](file://src/store/formSlice.ts#L114-L136)

### 最佳实践与调试技巧
- 最佳实践
  - 使用 LinkageRule 的 trigger 明确指定触发字段，避免不必要的规则执行
  - 合理设置 debounce，对远程请求类动作进行节流
  - 使用 setVisible 与 setDisabled 控制字段状态，减少无效渲染
  - 在开发环境启用追踪，生产环境关闭以降低开销
- 调试技巧
  - 使用 FormDebugger 查看最近执行链路与耗时
  - 通过 useDependencyTrace.getFieldTraces(fieldId) 快速定位某字段相关规则
  - 通过 useDependencyTrace.getRecentTraces(n) 查看最新 n 条记录

章节来源
- [src/components/FormDebugger.tsx:16-152](file://src/components/FormDebugger.tsx#L16-L152)
- [src/hooks/useDependencyTrace.ts:16-26](file://src/hooks/useDependencyTrace.ts#L16-L26)