# Hook API

<cite>
**本文引用的文件**
- [useFormEngine.ts](file://src/hooks/useFormEngine.ts)
- [useFieldState.ts](file://src/hooks/useFieldState.ts)
- [useDependencyTrace.ts](file://src/hooks/useDependencyTrace.ts)
- [types.ts](file://src/engine/types.ts)
- [dependency-graph.ts](file://src/engine/dependency-graph.ts)
- [scheduler.ts](file://src/engine/scheduler.ts)
- [action-executor.ts](file://src/engine/action-executor.ts)
- [schema-parser.ts](file://src/engine/schema-parser.ts)
- [middleware.ts](file://src/store/middleware.ts)
- [formSlice.ts](file://src/store/formSlice.ts)
- [traceSlice.ts](file://src/store/traceSlice.ts)
- [FormRenderer.tsx](file://src/components/FormRenderer.tsx)
- [FormDebugger.tsx](file://src/components/FormDebugger.tsx)
- [BasicDemo.tsx](file://src/pages/BasicDemo.tsx)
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
本文件为自定义 Hook 的完整 API 文档，聚焦以下三个核心 Hook：
- useFormEngine：表单引擎初始化与生命周期管理
- useFieldState：单字段状态订阅与读取
- useDependencyTrace：依赖链路追踪与调试信息获取

文档将详细说明每个 Hook 的初始化参数、返回值、使用方法、典型使用场景、最佳实践、常见问题与解决方案，并结合引擎内部的依赖图、调度器、动作执行器与 Redux 中间件，给出依赖关系、性能与内存管理建议。

## 项目结构
本项目采用“组件 + 引擎 + Hook + Store”的分层组织方式：
- Hooks 层：封装与表单引擎交互的 React Hook
- Engine 层：依赖图、调度器、动作执行器、Schema 解析器、条件求值器等
- Store 层：Redux Slice 与中间件，负责状态持久化与联动触发
- Components 层：表单渲染器与调试器，展示 Hook 的实际使用

```mermaid
graph TB
subgraph "Hooks 层"
H1["useFormEngine.ts"]
H2["useFieldState.ts"]
H3["useDependencyTrace.ts"]
end
subgraph "Engine 层"
E1["dependency-graph.ts"]
E2["scheduler.ts"]
E3["action-executor.ts"]
E4["schema-parser.ts"]
E5["types.ts"]
end
subgraph "Store 层"
S1["middleware.ts"]
S2["formSlice.ts"]
S3["traceSlice.ts"]
end
subgraph "Components 层"
C1["FormRenderer.tsx"]
C2["FormDebugger.tsx"]
end
H1 --> E1
H1 --> E2
H1 --> E3
H1 --> E4
H1 --> S2
H1 --> S1
H2 --> S2
H3 --> S3
S1 --> E1
S1 --> E2
S1 --> E3
S1 --> E5
C1 --> H1
C2 --> H3
```

图表来源
- [useFormEngine.ts:1-100](file://src/hooks/useFormEngine.ts#L1-L100)
- [useFieldState.ts:1-29](file://src/hooks/useFieldState.ts#L1-L29)
- [useDependencyTrace.ts:1-28](file://src/hooks/useDependencyTrace.ts#L1-L28)
- [dependency-graph.ts:1-224](file://src/engine/dependency-graph.ts#L1-L224)
- [scheduler.ts:1-101](file://src/engine/scheduler.ts#L1-L101)
- [action-executor.ts:1-125](file://src/engine/action-executor.ts#L1-L125)
- [schema-parser.ts:1-122](file://src/engine/schema-parser.ts#L1-L122)
- [middleware.ts:1-117](file://src/store/middleware.ts#L1-L117)
- [formSlice.ts:1-160](file://src/store/formSlice.ts#L1-L160)
- [traceSlice.ts:1-45](file://src/store/traceSlice.ts#L1-L45)
- [FormRenderer.tsx:1-75](file://src/components/FormRenderer.tsx#L1-L75)
- [FormDebugger.tsx:1-152](file://src/components/FormDebugger.tsx#L1-L152)

章节来源
- [useFormEngine.ts:1-100](file://src/hooks/useFormEngine.ts#L1-L100)
- [useFieldState.ts:1-29](file://src/hooks/useFieldState.ts#L1-L29)
- [useDependencyTrace.ts:1-28](file://src/hooks/useDependencyTrace.ts#L1-L28)
- [FormRenderer.tsx:1-75](file://src/components/FormRenderer.tsx#L1-L75)
- [FormDebugger.tsx:1-152](file://src/components/FormDebugger.tsx#L1-L152)

## 核心组件
本节概述三个 Hook 的职责与能力边界：
- useFormEngine：负责校验配置、解析默认值与初始 Meta、构建依赖图、初始化调度器与动作执行器、绑定 Redux、在初始化时触发一次规则评估、提供表单重置能力
- useFieldState：订阅单字段值与 Meta，避免全量渲染，提供默认 Meta 保障
- useDependencyTrace：订阅链路追踪记录与开关，提供按字段过滤与最近记录查询能力

章节来源
- [useFormEngine.ts:15-99](file://src/hooks/useFormEngine.ts#L15-L99)
- [useFieldState.ts:9-22](file://src/hooks/useFieldState.ts#L9-L22)
- [useDependencyTrace.ts:9-26](file://src/hooks/useDependencyTrace.ts#L9-L26)

## 架构总览
下图展示了 Hook 与引擎、中间件、Store 的交互关系与数据流：

```mermaid
sequenceDiagram
participant Comp as "组件(FormRenderer)"
participant Hook as "useFormEngine"
participant Parser as "SchemaParser"
participant Graph as "DependencyGraph"
participant Sch as "Scheduler"
participant Exec as "ActionExecutor"
participant MW as "linkageMiddleware"
participant Store as "Redux Store"
Comp->>Hook : 传入 FormConfig
Hook->>Parser : 校验配置/提取默认值/提取初始Meta
Hook->>Store : dispatch(initForm)
Hook->>Graph : build(rules)
Hook->>Sch : setDispatcher(execute)
Hook->>Exec : setContext(ActionContext)
Hook->>MW : setEngineInstances(Graph,Sch,Exec)
Hook->>Store : dispatch(setValue) 触发初始化规则
Store-->>MW : 监听 form/setValue
MW->>Graph : getAffectedRules(fieldId)
MW->>Exec : execute(actions)
Exec->>Store : dispatch(formActions.*) 更新值与Meta
Store-->>Comp : useSelector 订阅更新
```

图表来源
- [useFormEngine.ts:23-89](file://src/hooks/useFormEngine.ts#L23-L89)
- [schema-parser.ts:84-120](file://src/engine/schema-parser.ts#L84-L120)
- [dependency-graph.ts:19-70](file://src/engine/dependency-graph.ts#L19-L70)
- [scheduler.ts:19-87](file://src/engine/scheduler.ts#L19-L87)
- [action-executor.ts:31-96](file://src/engine/action-executor.ts#L31-L96)
- [middleware.ts:38-116](file://src/store/middleware.ts#L38-L116)
- [formSlice.ts:22-154](file://src/store/formSlice.ts#L22-L154)

## 详细组件分析

### useFormEngine Hook
- 作用
  - 初始化表单引擎：校验配置、解析默认值与初始 Meta、初始化表单状态
  - 构建依赖图并检测循环依赖
  - 创建调度器与动作执行器，绑定 ActionContext 到 Redux dispatch
  - 注册引擎实例到全局中间件，使 setValue 触发联动
  - 在初始化时对所有触发字段执行一次规则评估
  - 提供 resetForm 能力，基于当前配置重置表单

- 初始化参数
  - config: FormConfig
    - id、title、description、fields、rules、layout 等
    - fields：字段 Schema 数组，支持 group/array 等复合结构
    - rules：联动规则数组，包含 trigger、condition、actions、elseActions、priority、debounce、enabled 等

- 返回值
  - resetForm: 重置函数，会重新计算默认值与初始 Meta 并派发重置动作

- 关键流程与实现要点
  - 配置校验：使用 SchemaParser.validate 检查字段 ID 唯一性与规则引用合法性
  - 默认值与 Meta 提取：使用 SchemaParser.extractDefaultValues 与 extractFieldMeta
  - 依赖图构建与循环检测：build + detectCycle
  - 调度器与执行器：setDispatcher 绑定到中间件，setContext 绑定到 Redux dispatch
  - 初始化触发：对所有触发字段派发 setValue，确保初始状态正确
  - 清理：effect 返回值中清理调度器

- 使用场景
  - 页面首次挂载时传入完整的 FormConfig
  - 需要根据新配置重置表单时调用 resetForm

- 最佳实践
  - 将 FormConfig 作为稳定引用传递，避免不必要的重建
  - 在开发环境开启链路追踪，便于调试
  - 合理设置规则优先级与防抖，避免级联更新导致的性能问题

- 常见问题与解决
  - 配置校验失败：检查字段 ID 是否重复或规则引用了不存在的字段
  - 循环依赖警告：调整规则设计，避免字段间相互触发形成闭环
  - 初始状态异常：确认 SchemaParser 提取的默认值与 Meta 是否符合预期

章节来源
- [useFormEngine.ts:15-99](file://src/hooks/useFormEngine.ts#L15-L99)
- [schema-parser.ts:84-120](file://src/engine/schema-parser.ts#L84-L120)
- [dependency-graph.ts:19-125](file://src/engine/dependency-graph.ts#L19-L125)
- [scheduler.ts:19-87](file://src/engine/scheduler.ts#L19-L87)
- [action-executor.ts:31-96](file://src/engine/action-executor.ts#L31-L96)
- [middleware.ts:38-116](file://src/store/middleware.ts#L38-L116)
- [formSlice.ts:22-154](file://src/store/formSlice.ts#L22-L154)

### useFieldState Hook
- 作用
  - 订阅单字段的值与 Meta，避免全量渲染
  - 当字段 Meta 不存在时，提供默认值保障

- 参数
  - fieldId: string，字段唯一标识

- 返回值
  - value：字段当前值
  - meta：字段运行时 Meta（可见、禁用、必填、选项、额外属性、错误）

- 使用场景
  - 在 FieldRenderer 或子组件中仅读取某字段的值与状态
  - 需要避免因其他字段变化导致的重复渲染

- 最佳实践
  - 为每个字段单独调用 useFieldState，避免跨字段共享状态
  - 与 FormRenderer 的 FieldWrapper 组合使用，统一处理可见性

- 常见问题与解决
  - meta 为空：默认 Meta 会保证基本字段存在，但复杂字段（如数组/分组）需要确保 Schema 正确
  - 值未更新：确认字段是否在 Schema 中声明，以及联动规则是否正确执行

章节来源
- [useFieldState.ts:9-22](file://src/hooks/useFieldState.ts#L9-L22)
- [types.ts:160-168](file://src/engine/types.ts#L160-L168)

### useDependencyTrace Hook
- 作用
  - 订阅链路追踪记录与追踪开关
  - 提供按字段过滤与最近记录查询能力

- 返回值
  - records：全部追踪记录
  - enabled：追踪开关
  - getFieldTraces(fieldId)：返回与某字段相关的记录集合
  - getRecentTraces(count)：返回最近 N 条记录

- 使用场景
  - 调试联动规则：定位触发字段、条件结果、执行动作与影响范围
  - 性能分析：查看规则执行耗时与影响范围

- 最佳实践
  - 在开发环境默认开启追踪，生产环境关闭
  - 使用 getFieldTraces 快速定位特定字段的联动链路
  - 结合 FormDebugger 可视化查看链路与耗时

- 常见问题与解决
  - 记录过多：通过 traceSlice 的 maxRecords 限制与清空记录功能控制
  - 追踪未生效：确认 middleware 中的 setEngineInstances 已被 useFormEngine 调用

章节来源
- [useDependencyTrace.ts:9-26](file://src/hooks/useDependencyTrace.ts#L9-L26)
- [traceSlice.ts:11-40](file://src/store/traceSlice.ts#L11-L40)
- [middleware.ts:100-116](file://src/store/middleware.ts#L100-L116)

## 依赖分析
- Hook 与引擎组件的关系
  - useFormEngine 依赖 SchemaParser、DependencyGraph、Scheduler、ActionExecutor
  - useFieldState 依赖 Redux Store 的 form.values 与 form.fieldMeta
  - useDependencyTrace 依赖 Redux Store 的 trace.records 与 trace.enabled

- 中间件与调度链路
  - linkageMiddleware 监听 form/setValue，通过 DependencyGraph 查找受影响规则，使用 ActionExecutor 执行动作，最终写回 Redux

```mermaid
classDiagram
class DependencyGraph {
+build(rules)
+getAffectedRules(fieldId)
+detectCycle()
+topologicalSort()
+getAllTriggerFields()
+getDownstreamFields(fieldId)
}
class Scheduler {
+setDispatcher(dispatcher)
+enqueue(actions, debounce?)
+clear()
}
class ActionExecutor {
+setContext(context)
+execute(actions)
}
class SchemaParser {
+extractDefaultValues(fields)
+extractFieldMeta(fields)
+flattenFields(fields)
+validate(config)
}
class Middleware {
+linkageMiddleware
}
DependencyGraph <.. Middleware : "被使用"
Scheduler <.. Middleware : "被使用"
ActionExecutor <.. Middleware : "被使用"
SchemaParser <.. useFormEngine : "被使用"
DependencyGraph <.. useFormEngine : "被使用"
Scheduler <.. useFormEngine : "被使用"
ActionExecutor <.. useFormEngine : "被使用"
```

图表来源
- [dependency-graph.ts:8-224](file://src/engine/dependency-graph.ts#L8-L224)
- [scheduler.ts:10-101](file://src/engine/scheduler.ts#L10-L101)
- [action-executor.ts:25-125](file://src/engine/action-executor.ts#L25-L125)
- [schema-parser.ts:7-122](file://src/engine/schema-parser.ts#L7-L122)
- [middleware.ts:38-116](file://src/store/middleware.ts#L38-L116)
- [useFormEngine.ts:38-73](file://src/hooks/useFormEngine.ts#L38-L73)

章节来源
- [dependency-graph.ts:8-224](file://src/engine/dependency-graph.ts#L8-L224)
- [scheduler.ts:10-101](file://src/engine/scheduler.ts#L10-L101)
- [action-executor.ts:25-125](file://src/engine/action-executor.ts#L25-L125)
- [schema-parser.ts:7-122](file://src/engine/schema-parser.ts#L7-L122)
- [middleware.ts:38-116](file://src/store/middleware.ts#L38-L116)
- [useFormEngine.ts:38-73](file://src/hooks/useFormEngine.ts#L38-L73)

## 性能考量
- 合并与去重
  - Scheduler 在同一微任务内合并相同目标字段的 Action，减少重复渲染
  - 对带防抖的 Action，使用定时器去抖，降低远程请求频率

- 渲染优化
  - useFieldState 仅订阅单字段值与 Meta，避免全量渲染
  - FormRenderer 使用 memo 包裹，减少无效重渲染

- 初始化与批处理
  - useFormEngine 在初始化时一次性派发所有触发字段的 setValue，确保初始状态一致
  - formSlice 提供 batchUpdateMeta，用于调度器批量刷新 Meta

- 追踪成本控制
  - traceSlice 限制最大记录数，避免内存膨胀
  - 追踪默认仅在开发环境开启

章节来源
- [scheduler.ts:27-87](file://src/engine/scheduler.ts#L27-L87)
- [useFieldState.ts:9-22](file://src/hooks/useFieldState.ts#L9-L22)
- [FormRenderer.tsx:19-42](file://src/components/FormRenderer.tsx#L19-L42)
- [formSlice.ts:139-154](file://src/store/formSlice.ts#L139-L154)
- [traceSlice.ts:11-29](file://src/store/traceSlice.ts#L11-L29)

## 故障排查指南
- 配置校验失败
  - 现象：useFormEngine 控制台输出配置错误
  - 排查：检查字段 ID 是否重复；检查规则中的 trigger 与 actions 是否引用了存在的字段
  - 参考
    - [useFormEngine.ts:25-28](file://src/hooks/useFormEngine.ts#L25-L28)
    - [schema-parser.ts:84-120](file://src/engine/schema-parser.ts#L84-L120)

- 循环依赖警告
  - 现象：useFormEngine 输出循环依赖路径
  - 排查：调整规则设计，避免字段间相互触发
  - 参考
    - [useFormEngine.ts:42-45](file://src/hooks/useFormEngine.ts#L42-L45)
    - [dependency-graph.ts:76-125](file://src/engine/dependency-graph.ts#L76-L125)

- 初始状态异常
  - 现象：字段初始可见/禁用/必填不符合预期
  - 排查：确认 SchemaParser.extractFieldMeta 的默认值与字段 validation
  - 参考
    - [useFormEngine.ts:30-35](file://src/hooks/useFormEngine.ts#L30-L35)
    - [schema-parser.ts:35-58](file://src/engine/schema-parser.ts#L35-L58)

- 联动未生效
  - 现象：修改触发字段后未看到联动效果
  - 排查：确认 linkageMiddleware 已注册；确认 DependencyGraph 已构建；确认 ActionExecutor 已绑定上下文
  - 参考
    - [middleware.ts:38-116](file://src/store/middleware.ts#L38-L116)
    - [useFormEngine.ts:70-73](file://src/hooks/useFormEngine.ts#L70-L73)

- 追踪记录为空
  - 现象：useDependencyTrace 返回空记录
  - 排查：确认追踪开关已开启；确认中间件已记录；确认记录数量限制
  - 参考
    - [useDependencyTrace.ts:9-26](file://src/hooks/useDependencyTrace.ts#L9-L26)
    - [traceSlice.ts:11-29](file://src/store/traceSlice.ts#L11-L29)

## 结论
- useFormEngine 是表单引擎的入口，负责配置校验、状态初始化、依赖图构建、调度器与执行器绑定、联动触发与清理
- useFieldState 提供细粒度的状态订阅，是高性能渲染的关键
- useDependencyTrace 与中间件协同，提供强大的调试与性能分析能力
- 合理使用三者，可实现复杂联动场景下的高性能与可维护性

## 附录
- 示例页面与组件
  - BasicDemo：展示基础联动规则与布局配置
  - FormRenderer：集成 useFormEngine，动态渲染表单
  - FormDebugger：可视化展示追踪记录、字段值与 Meta

章节来源
- [BasicDemo.tsx:13-150](file://src/pages/BasicDemo.tsx#L13-L150)
- [FormRenderer.tsx:19-42](file://src/components/FormRenderer.tsx#L19-L42)
- [FormDebugger.tsx:16-125](file://src/components/FormDebugger.tsx#L16-L125)