# Hooks API

<cite>
**本文引用的文件**
- [useFormEngine.ts](file://src/hooks/useFormEngine.ts)
- [useFieldState.ts](file://src/hooks/useFieldState.ts)
- [useDependencyTrace.ts](file://src/hooks/useDependencyTrace.ts)
- [types.ts](file://src/engine/types.ts)
- [formSlice.ts](file://src/store/formSlice.ts)
- [traceSlice.ts](file://src/store/traceSlice.ts)
- [dependency-graph.ts](file://src/engine/dependency-graph.ts)
- [scheduler.ts](file://src/engine/scheduler.ts)
- [FormRenderer.tsx](file://src/components/FormRenderer.tsx)
- [FormDebugger.tsx](file://src/components/FormDebugger.tsx)
- [BasicDemo.tsx](file://src/pages/BasicDemo.tsx)
- [QuestionnaireDemo.tsx](file://src/pages/QuestionnaireDemo.tsx)
- [package.json](file://package.json)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖分析](#依赖分析)
7. [性能考量](#性能考量)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本文件系统化梳理 Vibe Coding 表单引擎的 Hooks API，重点围绕以下三个 Hook 展开：
- useFormEngine：负责表单引擎初始化、依赖图构建、调度器与动作执行器绑定、Redux 状态初始化与联动规则的首次执行。
- useFieldState：用于精准订阅单个字段的值与元信息（Meta），避免全量渲染。
- useDependencyTrace：用于获取链路追踪记录，辅助理解与调试字段间的依赖关系。

文档同时提供每个 Hook 的 API 参考、参数与返回值说明、组合使用模式与最佳实践，以及常见场景的使用示例与解决方案。

## 项目结构
本项目采用“引擎 + Hooks + Redux + 组件”的分层架构：
- 引擎层：依赖图、调度器、动作执行器、条件求值与模式解析等。
- Hooks 层：useFormEngine、useFieldState、useDependencyTrace。
- Redux 层：表单状态与追踪状态切片。
- 组件层：表单渲染器、调试器、字段渲染器等。

```mermaid
graph TB
subgraph "Hooks 层"
H1["useFormEngine"]
H2["useFieldState"]
H3["useDependencyTrace"]
end
subgraph "引擎层"
E1["DependencyGraph"]
E2["Scheduler"]
E3["ActionExecutor"]
E4["SchemaParser"]
end
subgraph "Redux 层"
R1["formSlice"]
R2["traceSlice"]
end
subgraph "组件层"
C1["FormRenderer"]
C2["FormDebugger"]
end
H1 --> E1
H1 --> E2
H1 --> E3
H1 --> E4
H1 --> R1
H1 --> R2
H2 --> R1
H3 --> R2
C1 --> H1
C2 --> H3
```

图表来源
- [useFormEngine.ts:15-99](file://src/hooks/useFormEngine.ts#L15-L99)
- [useFieldState.ts:9-22](file://src/hooks/useFieldState.ts#L9-L22)
- [useDependencyTrace.ts:9-27](file://src/hooks/useDependencyTrace.ts#L9-L27)
- [dependency-graph.ts:8-52](file://src/engine/dependency-graph.ts#L8-L52)
- [scheduler.ts:10-39](file://src/engine/scheduler.ts#L10-L39)
- [formSlice.ts:18-156](file://src/store/formSlice.ts#L18-L156)
- [traceSlice.ts:17-41](file://src/store/traceSlice.ts#L17-L41)
- [FormRenderer.tsx:19-42](file://src/components/FormRenderer.tsx#L19-L42)
- [FormDebugger.tsx:16-125](file://src/components/FormDebugger.tsx#L16-L125)

章节来源
- [FormRenderer.tsx:19-42](file://src/components/FormRenderer.tsx#L19-L42)
- [FormDebugger.tsx:16-125](file://src/components/FormDebugger.tsx#L16-L125)

## 核心组件
本节对三个 Hooks 的职责、输入输出、关键行为进行概览说明。

- useFormEngine
  - 职责：校验配置、提取默认值与字段元信息、初始化 Redux 表单状态、构建依赖图、创建调度器与动作执行器、绑定执行上下文、注册引擎实例、在初始化时触发一次规则执行。
  - 关键返回：resetForm 方法，用于重置表单至默认值与初始元信息。
  - 关键副作用：在组件卸载时清理调度器。

- useFieldState
  - 职责：订阅单个字段的值与元信息，避免全量渲染。
  - 返回：value、meta（若无元信息则回退默认值）。

- useDependencyTrace
  - 职责：订阅链路追踪记录与追踪开关；提供按字段过滤与按数量截取的便捷查询方法。
  - 返回：records、enabled，以及 getFieldTraces、getRecentTraces。

章节来源
- [useFormEngine.ts:15-99](file://src/hooks/useFormEngine.ts#L15-L99)
- [useFieldState.ts:9-22](file://src/hooks/useFieldState.ts#L9-L22)
- [useDependencyTrace.ts:9-27](file://src/hooks/useDependencyTrace.ts#L9-L27)

## 架构总览
下图展示 Hooks 与引擎、Redux、组件之间的交互关系与数据流。

```mermaid
sequenceDiagram
participant Comp as "组件(FormRenderer)"
participant Hook as "useFormEngine"
participant Graph as "DependencyGraph"
participant Sched as "Scheduler"
participant Exec as "ActionExecutor"
participant Store as "Redux(formSlice/traceSlice)"
Comp->>Hook : 传入 FormConfig
Hook->>Hook : 校验配置/提取默认值与Meta
Hook->>Store : dispatch(initForm)
Hook->>Graph : build(rules)
Hook->>Graph : detectCycle()
Hook->>Sched : new Scheduler()
Hook->>Exec : new ActionExecutor()
Hook->>Exec : setContext({dispatch})
Hook->>Sched : setDispatcher(executor.execute)
Hook->>Store : setEngineInstances(graph,scheduler,executor)
Hook->>Store : dispatch(setValue for triggers)
Hook-->>Comp : 返回 resetForm
```

图表来源
- [useFormEngine.ts:23-85](file://src/hooks/useFormEngine.ts#L23-L85)
- [dependency-graph.ts:19-52](file://src/engine/dependency-graph.ts#L19-L52)
- [scheduler.ts:19-39](file://src/engine/scheduler.ts#L19-L39)
- [formSlice.ts:22-33](file://src/store/formSlice.ts#L22-L33)

## 详细组件分析

### useFormEngine Hook
- 作用域与生命周期
  - 在初始化阶段完成配置校验、默认值与元信息注入、依赖图构建、调度器与执行器绑定、引擎实例注册、首次规则触发。
  - 卸载时清理调度器与防抖定时器。
- 参数
  - config: FormConfig（包含 id、title、fields、rules、可选布局等）。
- 返回
  - resetForm: 重置表单至默认值与初始元信息。
- 关键流程
  - 配置校验：通过 SchemaParser.validate。
  - 默认值与元信息：通过 SchemaParser.extractDefaultValues 与 extractFieldMeta。
  - 初始化 Redux：dispatch(formActions.initForm)。
  - 依赖图：new DependencyGraph().build(config.rules)，并检测循环依赖。
  - 调度器：new Scheduler()，setDispatcher((actions)=>executor.execute(actions))。
  - 执行上下文：executor.setContext({setValue, setVisible, setDisabled, setRequired, setOptions, setProps, resetField})。
  - 引擎实例注册：setEngineInstances(graph, scheduler, executor)。
  - 首次规则触发：遍历 getAllTriggerFields() 并 dispatch setValue。
- 性能与稳定性
  - 使用 setTimeout 延迟触发首次规则，确保状态已更新。
  - 调度器使用 microtask 合并同一事件循环内的多次触发，避免级联渲染风暴。
  - 循环依赖检测在构建依赖图时进行，发现后打印警告。
- 错误处理
  - 配置校验失败会输出错误日志。
  - 循环依赖检测失败会输出警告日志。

```mermaid
flowchart TD
Start(["useFormEngine 入口"]) --> Validate["校验配置(SchemaParser.validate)"]
Validate --> |通过| Extract["提取默认值/元信息"]
Validate --> |失败| LogErr["输出配置错误日志"]
Extract --> InitStore["dispatch(initForm)"]
InitStore --> BuildGraph["构建依赖图(DependencyGraph.build)"]
BuildGraph --> CycleCheck{"检测循环依赖"}
CycleCheck --> |存在| WarnCycle["输出循环依赖警告"]
CycleCheck --> |不存在| CreateSched["创建调度器"]
CreateSched --> CreateExec["创建执行器"]
CreateExec --> BindCtx["绑定执行上下文(ActionExecutor.setContext)"]
BindCtx --> SetDisp["设置调度器派发器(Scheduler.setDispatcher)"]
SetDisp --> Register["注册引擎实例(setEngineInstances)"]
Register --> FirstRun["延迟触发所有触发字段规则"]
FirstRun --> Cleanup["卸载时清理调度器"]
LogErr --> End(["结束"])
WarnCycle --> End
Cleanup --> End
```

图表来源
- [useFormEngine.ts:23-89](file://src/hooks/useFormEngine.ts#L23-L89)
- [dependency-graph.ts:76-125](file://src/engine/dependency-graph.ts#L76-L125)
- [scheduler.ts:69-87](file://src/engine/scheduler.ts#L69-L87)

章节来源
- [useFormEngine.ts:15-99](file://src/hooks/useFormEngine.ts#L15-L99)
- [types.ts:140-156](file://src/engine/types.ts#L140-L156)
- [formSlice.ts:22-33](file://src/store/formSlice.ts#L22-L33)
- [dependency-graph.ts:19-52](file://src/engine/dependency-graph.ts#L19-L52)
- [scheduler.ts:19-39](file://src/engine/scheduler.ts#L19-L39)

### useFieldState Hook
- 作用域与订阅
  - 精准订阅单个字段的值与元信息，避免全量渲染。
- 参数
  - fieldId: string（字段唯一标识）。
- 返回
  - value: 字段当前值。
  - meta: 字段元信息（默认 visible=true、disabled=false、required=false，若 Redux 中无对应元信息则回退默认值）。
- 使用建议
  - 在字段渲染组件中使用，配合 FormRenderer 的可见性控制，减少不必要的重渲染。

```mermaid
flowchart TD
Enter(["useFieldState 入口"]) --> SubValue["订阅 state.form.values[fieldId]"]
Enter --> SubMeta["订阅 state.form.fieldMeta[fieldId] 或回退默认Meta"]
SubValue --> Return["返回 {value, meta}"]
SubMeta --> Return
```

图表来源
- [useFieldState.ts:9-22](file://src/hooks/useFieldState.ts#L9-L22)
- [formSlice.ts:35-101](file://src/store/formSlice.ts#L35-L101)

章节来源
- [useFieldState.ts:9-22](file://src/hooks/useFieldState.ts#L9-L22)
- [formSlice.ts:35-101](file://src/store/formSlice.ts#L35-L101)

### useDependencyTrace Hook
- 作用域与订阅
  - 订阅链路追踪记录与追踪开关；提供按字段过滤与按数量截取的便捷查询方法。
- 返回
  - records: 追踪记录数组。
  - enabled: 追踪开关。
  - getFieldTraces(fieldId): 返回与某字段相关的记录（触发或受影响）。
  - getRecentTraces(count): 返回最近 N 条记录。
- 使用建议
  - 在调试面板中结合 FormDebugger 使用，实时观察规则执行链路与耗时。

```mermaid
flowchart TD
Enter(["useDependencyTrace 入口"]) --> SubRec["订阅 state.trace.records"]
Enter --> SubEn["订阅 state.trace.enabled"]
SubRec --> Ret["返回 {records, enabled, getFieldTraces, getRecentTraces}"]
SubEn --> Ret
```

图表来源
- [useDependencyTrace.ts:9-27](file://src/hooks/useDependencyTrace.ts#L9-L27)
- [traceSlice.ts:21-39](file://src/store/traceSlice.ts#L21-L39)

章节来源
- [useDependencyTrace.ts:9-27](file://src/hooks/useDependencyTrace.ts#L9-L27)
- [traceSlice.ts:21-39](file://src/store/traceSlice.ts#L21-L39)

## 依赖分析
- 组件耦合
  - FormRenderer 依赖 useFormEngine 以初始化引擎并读取初始化状态；依赖 useFieldState 的可见性控制实现字段显隐。
  - FormDebugger 依赖 useDependencyTrace 与 traceSlice 的 actions，用于展示与清空追踪记录。
- 数据流
  - 表单值与元信息由 Redux 维护，useFieldState 仅订阅；useFormEngine 通过 dispatch 初始化与更新。
  - 链路追踪由 traceSlice 维护，useDependencyTrace 提供查询接口。
- 外部依赖
  - React Hooks、React Redux、Ant Design UI 组件库。

```mermaid
graph LR
FR["FormRenderer"] --> UE["useFormEngine"]
FR --> FS["useFieldState"]
FD["FormDebugger"] --> UT["useDependencyTrace"]
UE --> DG["DependencyGraph"]
UE --> SCH["Scheduler"]
UE --> AX["ActionExecutor"]
UE --> FSlice["formSlice"]
UE --> TSlice["traceSlice"]
UT --> TSlice
```

图表来源
- [FormRenderer.tsx:19-42](file://src/components/FormRenderer.tsx#L19-L42)
- [FormDebugger.tsx:16-125](file://src/components/FormDebugger.tsx#L16-L125)
- [useFormEngine.ts:15-99](file://src/hooks/useFormEngine.ts#L15-L99)
- [useFieldState.ts:9-22](file://src/hooks/useFieldState.ts#L9-L22)
- [useDependencyTrace.ts:9-27](file://src/hooks/useDependencyTrace.ts#L9-L27)
- [dependency-graph.ts:8-52](file://src/engine/dependency-graph.ts#L8-L52)
- [scheduler.ts:10-39](file://src/engine/scheduler.ts#L10-L39)
- [formSlice.ts:18-156](file://src/store/formSlice.ts#L18-L156)
- [traceSlice.ts:17-41](file://src/store/traceSlice.ts#L17-L41)

章节来源
- [FormRenderer.tsx:19-42](file://src/components/FormRenderer.tsx#L19-L42)
- [FormDebugger.tsx:16-125](file://src/components/FormDebugger.tsx#L16-L125)

## 性能考量
- 调度器合并策略
  - 同一事件循环内多次触发会被合并为一个微任务执行，去重相同目标字段的同类型 Action，后者覆盖前者，降低渲染成本。
- 防抖机制
  - 对带防抖延迟的 Action，使用防抖定时器合并多次触发，适用于远程请求类动作。
- 依赖图拓扑排序
  - 通过入度统计与 BFS 实现拓扑排序，保证依赖关系正确的处理顺序，避免重复计算。
- 循环依赖检测
  - 使用 DFS 检测循环依赖，发现后输出警告，便于提前规避。

章节来源
- [scheduler.ts:27-87](file://src/engine/scheduler.ts#L27-L87)
- [dependency-graph.ts:131-188](file://src/engine/dependency-graph.ts#L131-L188)
- [dependency-graph.ts:76-125](file://src/engine/dependency-graph.ts#L76-L125)

## 故障排查指南
- 配置校验失败
  - 现象：控制台输出配置错误日志。
  - 排查：检查 FormConfig 的 fields、rules、布局等字段是否符合类型定义。
- 循环依赖警告
  - 现象：控制台输出循环依赖路径。
  - 排查：调整规则的触发字段与目标字段，避免相互依赖形成闭环。
- 追踪记录为空
  - 现象：调试面板无记录。
  - 排查：确认 trace.enabled 为 true，且已触发规则；可通过 FormDebugger 的开关按钮开启追踪。
- 字段元信息缺失
  - 现象：字段显示默认元信息。
  - 排查：确认 SchemaParser.extractFieldMeta 已正确提取字段元信息；或在 Redux 中手动设置。

章节来源
- [useFormEngine.ts:25-28](file://src/hooks/useFormEngine.ts#L25-L28)
- [useFormEngine.ts:42-45](file://src/hooks/useFormEngine.ts#L42-L45)
- [FormDebugger.tsx:55-60](file://src/components/FormDebugger.tsx#L55-L60)
- [useFieldState.ts:24-28](file://src/hooks/useFieldState.ts#L24-L28)

## 结论
本 Hooks API 体系以 TCA（触发-条件-动作）为核心，结合依赖图与调度器，实现了高性能、可调试的表单联动能力。useFormEngine 负责引擎初始化与规则执行，useFieldState 提供精准状态订阅，useDependencyTrace 提供链路追踪与调试能力。通过合理使用这些 Hooks，开发者可以快速构建复杂的联动表单，并在开发与生产环境中获得良好的可观测性与性能表现。

## 附录

### API 参考

- useFormEngine
  - 参数
    - config: FormConfig
  - 返回
    - resetForm: () => void
  - 适用场景
    - 初始化表单引擎、批量联动规则、首次状态同步。
  - 注意事项
    - 配置必须通过 SchemaParser.validate 校验。
    - 首次规则触发使用 setTimeout 延迟，确保状态已更新。
  - 示例路径
    - [BasicDemo.tsx:13-150](file://src/pages/BasicDemo.tsx#L13-L150)
    - [QuestionnaireDemo.tsx:13-298](file://src/pages/QuestionnaireDemo.tsx#L13-L298)

- useFieldState
  - 参数
    - fieldId: string
  - 返回
    - value: unknown
    - meta: FieldMeta（默认 visible=true、disabled=false、required=false）
  - 适用场景
    - 字段渲染组件中获取值与元信息，避免全量渲染。
  - 示例路径
    - [FormRenderer.tsx:49-72](file://src/components/FormRenderer.tsx#L49-L72)

- useDependencyTrace
  - 返回
    - records: TraceRecord[]
    - enabled: boolean
    - getFieldTraces(fieldId): TraceRecord[]
    - getRecentTraces(count): TraceRecord[]
  - 适用场景
    - 调试联动链路、定位字段间依赖关系。
  - 示例路径
    - [FormDebugger.tsx:16-125](file://src/components/FormDebugger.tsx#L16-L125)

### 组合使用模式与最佳实践
- 初始化与渲染
  - 在根组件中使用 useFormEngine 初始化引擎，随后使用 FormRenderer 渲染表单。
  - 使用 useFieldState 在字段组件中订阅值与元信息，避免全量渲染。
- 调试与优化
  - 使用 useDependencyTrace 与 FormDebugger 实时查看链路与耗时，定位性能瓶颈。
  - 合理设置规则优先级与防抖延迟，减少远程请求带来的抖动。
- 规则设计
  - 避免循环依赖，必要时拆分规则或引入中间状态。
  - 使用拓扑排序思想，将依赖关系清晰化，便于维护与扩展。

章节来源
- [FormRenderer.tsx:19-42](file://src/components/FormRenderer.tsx#L19-L42)
- [useFieldState.ts:9-22](file://src/hooks/useFieldState.ts#L9-L22)
- [useDependencyTrace.ts:9-27](file://src/hooks/useDependencyTrace.ts#L9-L27)
- [FormDebugger.tsx:16-125](file://src/components/FormDebugger.tsx#L16-L125)

### 常见使用场景与示例路径
- 基础联动演示
  - 用户类型选择 -> 显隐企业名称/个人年龄字段；多条件组合触发必填/提示语；空值判断触发禁用。
  - 示例路径
    - [BasicDemo.tsx:13-150](file://src/pages/BasicDemo.tsx#L13-L150)

- 动态问卷演示
  - 问卷类型切换 -> 动态显示不同字段组；答案联动 -> 根据评分显示不满意原因；开关联动 -> Bug反馈开关控制描述框；复杂条件 -> 员工 + 工作年限>5 + 不满意 = 高风险；动态数组 -> 可增删的联系人列表。
  - 示例路径
    - [QuestionnaireDemo.tsx:13-298](file://src/pages/QuestionnaireDemo.tsx#L13-L298)