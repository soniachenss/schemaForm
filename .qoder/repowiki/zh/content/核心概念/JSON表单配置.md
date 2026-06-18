# JSON表单配置

<cite>
**本文档引用的文件**
- [src/engine/types.ts](file://src/engine/types.ts)
- [src/engine/schema-parser.ts](file://src/engine/schema-parser.ts)
- [src/engine/condition-evaluator.ts](file://src/engine/condition-evaluator.ts)
- [src/engine/action-executor.ts](file://src/engine/action-executor.ts)
- [src/engine/dependency-graph.ts](file://src/engine/dependency-graph.ts)
- [src/engine/scheduler.ts](file://src/engine/scheduler.ts)
- [src/components/FormRenderer.tsx](file://src/components/FormRenderer.tsx)
- [src/components/FieldRenderer.tsx](file://src/components/FieldRenderer.tsx)
- [src/store/formSlice.ts](file://src/store/formSlice.ts)
- [src/hooks/useFormEngine.ts](file://src/hooks/useFormEngine.ts)
- [src/components/FormDebugger.tsx](file://src/components/FormDebugger.tsx)
- [src/pages/BasicDemo.tsx](file://src/pages/BasicDemo.tsx)
- [src/pages/QuestionnaireDemo.tsx](file://src/pages/QuestionnaireDemo.tsx)
- [src/pages/TemplateDemo.tsx](file://src/pages/TemplateDemo.tsx)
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
本项目提供基于 JSON 的表单配置能力，通过 FormConfig 接口定义表单结构、字段、联动规则与布局，结合 TCA（触发-条件-动作）模型实现强大的动态联动。核心特性包括：
- 完整的表单 JSON 配置模型（id、title、description、fields、rules、layout）
- 字段类型丰富（输入、选择、日期、数组、分组等）
- 联动规则支持多条件组合、表达式、优先级与防抖
- 布局配置支持垂直、水平、内联
- 配置解析、依赖图构建、调度器批处理与 Action 执行
- 调试面板可视化追踪联动链路

## 项目结构
项目采用“页面 + 组件 + 引擎 + 存储”的分层组织方式：
- 页面层：提供演示页面（基础联动、问卷、模板化）
- 组件层：表单渲染器、字段渲染器、调试面板
- 引擎层：类型定义、Schema 解析、条件求值、Action 执行、依赖图、调度器
- 存储层：Redux Toolkit 状态管理（values、fieldMeta、initialized）

```mermaid
graph TB
subgraph "页面"
Basic["BasicDemo.tsx"]
Ques["QuestionnaireDemo.tsx"]
Temp["TemplateDemo.tsx"]
end
subgraph "组件"
FR["FormRenderer.tsx"]
FldR["FieldRenderer.tsx"]
Debug["FormDebugger.tsx"]
end
subgraph "引擎"
Types["types.ts"]
Parser["schema-parser.ts"]
Cond["condition-evaluator.ts"]
Exec["action-executor.ts"]
Graph["dependency-graph.ts"]
Sched["scheduler.ts"]
end
subgraph "存储"
Store["formSlice.ts"]
end
Basic --> FR
Ques --> FR
Temp --> FR
FR --> FldR
FR --> Store
FR --> Graph
FR --> Sched
Sched --> Exec
Exec --> Store
Parser --> Store
Cond --> FR
Debug --> Store
```

图表来源
- [src/pages/BasicDemo.tsx:1-174](file://src/pages/BasicDemo.tsx#L1-L174)
- [src/pages/QuestionnaireDemo.tsx:1-325](file://src/pages/QuestionnaireDemo.tsx#L1-L325)
- [src/pages/TemplateDemo.tsx:1-236](file://src/pages/TemplateDemo.tsx#L1-L236)
- [src/components/FormRenderer.tsx:1-75](file://src/components/FormRenderer.tsx#L1-L75)
- [src/components/FieldRenderer.tsx:1-178](file://src/components/FieldRenderer.tsx#L1-L178)
- [src/components/FormDebugger.tsx:1-152](file://src/components/FormDebugger.tsx#L1-L152)
- [src/engine/types.ts:140-156](file://src/engine/types.ts#L140-L156)
- [src/engine/schema-parser.ts:1-122](file://src/engine/schema-parser.ts#L1-L122)
- [src/engine/condition-evaluator.ts:1-176](file://src/engine/condition-evaluator.ts#L1-L176)
- [src/engine/action-executor.ts:1-125](file://src/engine/action-executor.ts#L1-L125)
- [src/engine/dependency-graph.ts:1-224](file://src/engine/dependency-graph.ts#L1-L224)
- [src/engine/scheduler.ts:1-101](file://src/engine/scheduler.ts#L1-L101)
- [src/store/formSlice.ts:1-160](file://src/store/formSlice.ts#L1-L160)

章节来源
- [package.json:1-31](file://package.json#L1-L31)

## 核心组件
本节聚焦 FormConfig 接口及其子结构，解释设计理念、字段含义、数据类型、默认值与使用场景。

- FormConfig（表单配置）
  - id: string（唯一标识，用于调试与追踪）
  - title: string（表单标题）
  - description?: string（表单描述）
  - fields: FieldSchema[]（字段定义数组）
  - rules: LinkageRule[]（联动规则数组）
  - layout?: Layout（布局配置）
    - type: 'vertical' | 'horizontal' | 'inline'
    - columns?: number（列数，可选）
    - labelCol?: number（标签宽度栅格占位，水平布局）
    - wrapperCol?: number（控件宽度栅格占位，水平布局）

- FieldSchema（字段定义）
  - id: string（字段唯一标识，支持嵌套路径）
  - type: FieldType（字段类型）
  - label: string（显示标签）
  - defaultValue?: unknown（默认值；数组类型默认空数组；分组类型无默认值）
  - placeholder?: string（占位提示）
  - options?: FieldOption[]（选项列表）
  - props?: Record<string, unknown>（传递给底层控件的额外属性）
  - children?: FieldSchema[]（子字段，仅 group 类型有效）
  - validation?: ValidationRule[]（校验规则）

- ValidationRule（校验规则）
  - type: 'required' | 'min' | 'max' | 'pattern' | 'custom'
  - value?: unknown（规则参数）
  - message: string（错误消息）

- LinkageRule（联动规则）
  - id: string（规则唯一标识）
  - trigger: string[]（触发字段 ID 列表）
  - condition: ConditionNode（条件表达式树）
  - actions: Action[]（满足条件时执行的动作）
  - elseActions?: Action[]（不满足条件时执行的动作）
  - priority?: number（优先级，数值越大优先级越高）
  - debounce?: number（防抖延迟，毫秒，用于远程请求类 Action）
  - enabled?: boolean（是否启用）

- ConditionNode（条件表达式树）
  - AndCondition: { type: 'and'; children: ConditionNode[] }
  - OrCondition: { type: 'or'; children: ConditionNode[] }
  - NotCondition: { type: 'not'; child: ConditionNode }
  - CompareCondition: { type: 'compare'; field: string; operator: Operator; value: unknown }
  - ExpressionCondition: { type: 'expression'; expr: string }

- Action（动作）
  - setValue | setVisible | setDisabled | setRequired | setOptions | setProps | validate | fetchOptions | reset
  - target: string（目标字段 ID）
  - payload?: unknown（动作载荷）

- 布局配置（Layout）
  - type: 'vertical' | 'horizontal' | 'inline'
  - columns?: number（列数）
  - labelCol?: number（水平布局下标签所占栅格）
  - wrapperCol?: number（水平布局下控件所占栅格）

章节来源
- [src/engine/types.ts:140-156](file://src/engine/types.ts#L140-L156)
- [src/engine/types.ts:24-35](file://src/engine/types.ts#L24-L35)
- [src/engine/types.ts:37-42](file://src/engine/types.ts#L37-L42)
- [src/engine/types.ts:121-138](file://src/engine/types.ts#L121-L138)
- [src/engine/types.ts:62-96](file://src/engine/types.ts#L62-L96)
- [src/engine/types.ts:112-117](file://src/engine/types.ts#L112-L117)

## 架构总览
表单配置从 JSON 到 UI 的端到端流程如下：

```mermaid
sequenceDiagram
participant Page as "页面"
participant Renderer as "FormRenderer"
participant Engine as "useFormEngine"
participant Parser as "SchemaParser"
participant Store as "Redux Store"
participant Graph as "DependencyGraph"
participant Sched as "Scheduler"
participant Exec as "ActionExecutor"
Page->>Renderer : 传入 FormConfig
Renderer->>Engine : 初始化引擎
Engine->>Parser : 校验配置/提取默认值/初始Meta
Parser-->>Engine : 默认值、初始Meta、校验结果
Engine->>Store : initForm(values, fieldMeta)
Engine->>Graph : build(rules)
Graph-->>Engine : 依赖图构建完成
Engine->>Sched : setDispatcher(executor.execute)
Engine->>Store : 触发初始值延迟
Renderer->>Store : 渲染字段
Note over Renderer,Store : 用户交互触发字段变化
Store-->>Engine : dispatch setValue(...)
Engine->>Graph : getAffectedRules(fieldId)
Graph-->>Engine : 规则列表按优先级排序
Engine->>Sched : enqueue(actions, debounce?)
Sched-->>Exec : flush 合并后的动作
Exec-->>Store : 批量更新字段状态
Store-->>Renderer : 触发重新渲染
```

图表来源
- [src/hooks/useFormEngine.ts:15-99](file://src/hooks/useFormEngine.ts#L15-L99)
- [src/engine/schema-parser.ts:84-121](file://src/engine/schema-parser.ts#L84-L121)
- [src/engine/dependency-graph.ts:19-52](file://src/engine/dependency-graph.ts#L19-L52)
- [src/engine/scheduler.ts:27-87](file://src/engine/scheduler.ts#L27-L87)
- [src/engine/action-executor.ts:38-96](file://src/engine/action-executor.ts#L38-L96)
- [src/store/formSlice.ts:22-33](file://src/store/formSlice.ts#L22-L33)
- [src/components/FormRenderer.tsx:19-42](file://src/components/FormRenderer.tsx#L19-L42)

## 详细组件分析

### FormConfig 设计与字段详解
- 表单基本信息
  - id: 全局唯一标识，用于调试与追踪
  - title/description: 用于展示与可访问性
- 字段定义（fields）
  - 支持多种类型：输入、文本域、选择、单选、多选、数字、日期、开关、数组、分组
  - 分组字段用于逻辑分组，数组字段用于动态列表
  - 默认值策略：数组默认空数组；分组递归展开；其他类型使用字段默认值或未定义
- 联动规则（rules）
  - 触发字段集合、条件表达式树、满足/不满足分支动作、优先级与防抖
  - 支持复杂条件组合与自定义表达式
- 布局配置（layout）
  - 支持垂直、水平、内联三种布局
  - 水平布局支持 labelCol/wrapperCol 精细控制

章节来源
- [src/engine/types.ts:140-156](file://src/engine/types.ts#L140-L156)
- [src/engine/schema-parser.ts:11-30](file://src/engine/schema-parser.ts#L11-L30)
- [src/components/FormRenderer.tsx:27-36](file://src/components/FormRenderer.tsx#L27-L36)

### 字段渲染与联动执行链路
- 字段渲染
  - FieldRenderer 根据字段类型映射到 Ant Design 控件
  - 使用 useFieldState 精准订阅字段值与元信息，配合 React.memo 避免无关渲染
- 联动执行
  - 用户修改字段值触发 dispatch setValue
  - 引擎根据依赖图定位受影响规则，按优先级排序
  - 调度器合并同目标字段的重复动作，必要时应用防抖
  - Action 执行器将动作翻译为对 Redux Store 的更新

```mermaid
flowchart TD
Start(["字段值变更"]) --> Dispatch["dispatch setValue(...)"]
Dispatch --> GetRules["DependencyGraph.getAffectedRules(fieldId)"]
GetRules --> Sort["按 priority 排序"]
Sort --> Enqueue["Scheduler.enqueue(actions, debounce?)"]
Enqueue --> Flush{"flush 合并"}
Flush --> Merge["去重/合并同目标动作"]
Merge --> Exec["ActionExecutor.execute(merged)"]
Exec --> UpdateStore["Redux Store 批量更新"]
UpdateStore --> Render["FormRenderer 重新渲染"]
Render --> End(["UI 更新完成"])
```

图表来源
- [src/engine/dependency-graph.ts:58-70](file://src/engine/dependency-graph.ts#L58-L70)
- [src/engine/scheduler.ts:69-87](file://src/engine/scheduler.ts#L69-L87)
- [src/engine/action-executor.ts:38-96](file://src/engine/action-executor.ts#L38-L96)
- [src/store/formSlice.ts:139-154](file://src/store/formSlice.ts#L139-L154)
- [src/components/FieldRenderer.tsx:17-45](file://src/components/FieldRenderer.tsx#L17-L45)

章节来源
- [src/components/FieldRenderer.tsx:17-178](file://src/components/FieldRenderer.tsx#L17-L178)
- [src/store/formSlice.ts:35-154](file://src/store/formSlice.ts#L35-L154)

### 条件表达式求值
- 支持 AND/OR/NOT/比较/表达式五种节点
- 比较操作符覆盖相等、不等、大小比较、包含/不包含、枚举包含/不包含、空值判断、正则匹配
- 表达式求值采用安全沙箱（Function 构造器），支持字段引用与简单运算
- 嵌套值访问支持“a.b.c”和“arr[0].field”格式

```mermaid
flowchart TD
Enter(["evaluateCondition(node, values)"]) --> Type{"节点类型？"}
Type --> |and| AndEval["evaluateAnd(children)"]
Type --> |or| OrEval["evaluateOr(children)"]
Type --> |not| NotEval["!evaluate(child)"]
Type --> |compare| CmpEval["evaluateCompare(field, op, value)"]
Type --> |expression| ExprEval["evaluateExpression(expr)"]
AndEval --> Ret["返回布尔值"]
OrEval --> Ret
NotEval --> Ret
CmpEval --> Ret
ExprEval --> Ret
```

图表来源
- [src/engine/condition-evaluator.ts:7-26](file://src/engine/condition-evaluator.ts#L7-L26)
- [src/engine/condition-evaluator.ts:61-136](file://src/engine/condition-evaluator.ts#L61-L136)
- [src/engine/condition-evaluator.ts:143-159](file://src/engine/condition-evaluator.ts#L143-L159)
- [src/engine/condition-evaluator.ts:165-175](file://src/engine/condition-evaluator.ts#L165-L175)

章节来源
- [src/engine/condition-evaluator.ts:1-176](file://src/engine/condition-evaluator.ts#L1-L176)

### Schema 解析与配置验证
- 默认值提取：遍历字段树，数组默认空数组，分组递归展开，其他类型使用 defaultValue 或未定义
- 初始 Meta 提取：可见性默认 true，禁用默认 false，必填由 validation 中 required 决定，选项与 props 从字段继承
- 扁平化字段：生成字段 ID 到 Schema 的映射，便于快速查找
- 配置验证：检查字段 ID 唯一性；检查规则引用的触发字段与目标字段是否存在

```mermaid
flowchart TD
ParseStart(["SchemaParser.validate(config)"]) --> CheckIds["遍历字段树<br/>检查ID唯一性"]
CheckIds --> CheckRules["遍历规则<br/>检查trigger/target存在性"]
CheckRules --> Errors{"是否有错误？"}
Errors --> |是| ReturnErr["返回错误列表"]
Errors --> |否| ReturnOk["返回空数组"]
```

图表来源
- [src/engine/schema-parser.ts:84-121](file://src/engine/schema-parser.ts#L84-L121)

章节来源
- [src/engine/schema-parser.ts:1-122](file://src/engine/schema-parser.ts#L1-L122)

### 调度器与 Action 执行
- 调度器
  - 合并同一微任务内的多次触发，避免级联联动导致的多次渲染
  - 支持带防抖的入队，针对远程请求类 Action
  - flush 时对同目标字段的同类型动作进行去重，保留后者
- Action 执行器
  - 将动作翻译为对 Redux Store 的更新
  - 支持 fetchOptions 远程选项加载（内部发起 HTTP 请求）

```mermaid
classDiagram
class Scheduler {
+enqueue(actions, debounce?)
+clear()
-flush()
}
class ActionExecutor {
+setContext(ctx)
+execute(actions)
-executeSingle(action)
-handleFetchOptions(action)
}
Scheduler --> ActionExecutor : "派发动作"
```

图表来源
- [src/engine/scheduler.ts:10-101](file://src/engine/scheduler.ts#L10-L101)
- [src/engine/action-executor.ts:25-125](file://src/engine/action-executor.ts#L25-L125)

章节来源
- [src/engine/scheduler.ts:1-101](file://src/engine/scheduler.ts#L1-L101)
- [src/engine/action-executor.ts:1-125](file://src/engine/action-executor.ts#L1-L125)

### 依赖图与循环检测
- 构建阶段：建立触发字段到规则的映射，以及目标字段到源触发字段的映射
- 查询：O(1) 获取某字段受影响的规则列表，并按优先级排序
- 循环检测：DFS 检测规则链路中的循环依赖
- 拓扑排序：确定字段处理顺序，保证依赖关系正确

```mermaid
classDiagram
class DependencyGraph {
+build(rules)
+getAffectedRules(fieldId) LinkageRule[]
+detectCycle() string[]|null
+topologicalSort() string[]
+getAllTriggerFields() string[]
+getDownstreamFields(fieldId) string[]
}
```

图表来源
- [src/engine/dependency-graph.ts:8-224](file://src/engine/dependency-graph.ts#L8-L224)

章节来源
- [src/engine/dependency-graph.ts:1-224](file://src/engine/dependency-graph.ts#L1-L224)

### 表单渲染与调试
- FormRenderer
  - 根据 layout 渲染 Ant Design Form，支持水平/垂直/内联布局
  - 包装字段渲染器，处理可见性与分组边界
- FormDebugger
  - 展示最近 20 条执行链路、字段值与字段 Meta
  - 支持开启/关闭追踪、清空记录、折叠面板

章节来源
- [src/components/FormRenderer.tsx:19-75](file://src/components/FormRenderer.tsx#L19-L75)
- [src/components/FormDebugger.tsx:16-152](file://src/components/FormDebugger.tsx#L16-L152)

## 依赖分析
- 组件耦合
  - FormRenderer 依赖 Redux Store 与引擎实例（通过 Hook 注入）
  - FieldRenderer 依赖 useFieldState 与 Redux dispatch
  - useFormEngine 串联解析、依赖图、调度器与执行器
- 外部依赖
  - Ant Design 作为 UI 基础库
  - Redux Toolkit 管理表单状态
  - 浏览器原生 fetch 用于远程选项加载

```mermaid
graph LR
FR["FormRenderer"] --> Store["Redux Store"]
FR --> EngineHook["useFormEngine"]
EngineHook --> Parser["SchemaParser"]
EngineHook --> Graph["DependencyGraph"]
EngineHook --> Sched["Scheduler"]
Sched --> Exec["ActionExecutor"]
Exec --> Store
FR --> FldR["FieldRenderer"]
FR --> Debug["FormDebugger"]
```

图表来源
- [src/hooks/useFormEngine.ts:15-99](file://src/hooks/useFormEngine.ts#L15-L99)
- [src/components/FormRenderer.tsx:19-75](file://src/components/FormRenderer.tsx#L19-L75)
- [src/components/FieldRenderer.tsx:17-45](file://src/components/FieldRenderer.tsx#L17-L45)
- [src/components/FormDebugger.tsx:16-152](file://src/components/FormDebugger.tsx#L16-L152)

章节来源
- [package.json:10-29](file://package.json#L10-L29)

## 性能考量
- 渲染优化
  - FieldRenderer 使用 memo 与精准订阅，避免无关字段渲染
  - FormRenderer 对字段包装器使用 memo
- 联动优化
  - 调度器在微任务内合并多次触发，减少渲染次数
  - 同目标字段动作去重，保留最后一次生效
  - 支持防抖，适用于远程选项加载等异步动作
- 数据结构
  - 字段扁平化映射用于 O(1) 快速查找
  - 依赖图按优先级排序，确保高优先级规则先执行

## 故障排查指南
- 配置校验失败
  - 检查字段 ID 是否唯一
  - 检查规则的 trigger 与 action.target 是否存在于字段树
- 联动未生效
  - 确认触发字段 ID 正确，条件表达式语法正确
  - 检查规则优先级与防抖设置
  - 使用调试面板查看链路与耗时
- 远程选项加载失败
  - 确认 fetchOptions 的 url 与参数配置正确
  - 检查网络与跨域设置
- 循环依赖
  - 依赖图会检测并警告循环路径，需重构规则避免闭环

章节来源
- [src/engine/schema-parser.ts:84-121](file://src/engine/schema-parser.ts#L84-L121)
- [src/engine/dependency-graph.ts:76-125](file://src/engine/dependency-graph.ts#L76-L125)
- [src/engine/action-executor.ts:101-123](file://src/engine/action-executor.ts#L101-L123)
- [src/components/FormDebugger.tsx:88-101](file://src/components/FormDebugger.tsx#L88-L101)

## 结论
本项目通过 FormConfig 将表单结构、联动规则与布局统一抽象为 JSON，结合 TCA 模型与工程化的依赖图、调度器与执行器，实现了高性能、可维护、可调试的动态表单系统。推荐在实际项目中遵循字段 ID 命名规范、合理使用优先级与防抖、利用调试面板进行链路追踪与性能优化。

## 附录

### JSON 配置示例（路径索引）
- 基础联动示例
  - [基础配置（用户类型联动）:13-150](file://src/pages/BasicDemo.tsx#L13-L150)
- 动态问卷示例
  - [问卷配置（多类型、多条件、数组字段）:13-298](file://src/pages/QuestionnaireDemo.tsx#L13-L298)
- 模板化配置示例
  - [注册模板:11-49](file://src/pages/TemplateDemo.tsx#L11-L49)
  - [反馈模板:51-113](file://src/pages/TemplateDemo.tsx#L51-L113)
  - [订单模板:115-183](file://src/pages/TemplateDemo.tsx#L115-L183)

### 字段 ID 命名规范与最佳实践
- 命名规范
  - 使用小驼峰或点号分隔的路径，避免特殊字符
  - 数组字段建议使用复数形式，便于扩展
- 最佳实践
  - 保持字段 ID 唯一，避免跨分组冲突
  - 分组字段仅用于 UI 逻辑分组，不改变字段 ID 命名
  - 为复杂联动设置明确的优先级，避免相互覆盖
  - 对远程选项加载使用防抖，避免频繁请求
  - 在规则中尽量使用明确的比较操作符，避免正则误判

### 配置验证规则
- 字段 ID 唯一性
- 规则触发字段必须存在于字段树
- 规则动作目标字段必须存在于字段树
- 建议在开发阶段打印校验错误，生产阶段拦截异常

章节来源
- [src/engine/schema-parser.ts:84-121](file://src/engine/schema-parser.ts#L84-L121)