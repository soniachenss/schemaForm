# FormDebugger 调试器

<cite>
**本文档引用的文件**
- [FormDebugger.tsx](file://src/components/FormDebugger.tsx)
- [traceSlice.ts](file://src/store/traceSlice.ts)
- [useDependencyTrace.ts](file://src/hooks/useDependencyTrace.ts)
- [middleware.ts](file://src/store/middleware.ts)
- [types.ts](file://src/engine/types.ts)
- [dependency-graph.ts](file://src/engine/dependency-graph.ts)
- [condition-evaluator.ts](file://src/engine/condition-evaluator.ts)
- [action-executor.ts](file://src/engine/action-executor.ts)
- [scheduler.ts](file://src/engine/scheduler.ts)
- [useFormEngine.ts](file://src/hooks/useFormEngine.ts)
- [BasicDemo.tsx](file://src/pages/BasicDemo.tsx)
- [formSlice.ts](file://src/store/formSlice.ts)
- [index.ts](file://src/engine/index.ts)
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
FormDebugger 是一个专为表单联动引擎设计的可视化调试面板，帮助开发者在表单开发与维护过程中快速定位和分析联动逻辑问题。它提供以下关键能力：
- 实时状态查看：查看当前表单字段值与字段元信息（可见性、禁用、必填、选项、属性等）
- 联动链路追踪：以时间轴形式展示“触发字段 → 规则 → 影响字段”的完整执行链路，并标注条件结果与耗时
- 联动规则调试：基于依赖图与条件求值器，直观呈现规则匹配与动作执行情况
- 交互式开关：支持开启/关闭追踪、清空记录、折叠/展开面板
- 与开发者工具协同：结合浏览器控制台与 Redux DevTools，进行更深入的问题定位

## 项目结构
FormDebugger 位于组件层，与引擎层、状态层紧密协作：
- 组件层：FormDebugger.tsx 提供 UI 与交互
- 状态层：traceSlice.ts 管理追踪记录与开关；formSlice.ts 管理表单值与元信息
- 引擎层：middleware.ts 作为 Redux 中间件，在字段值变更时触发规则评估与动作执行，并在开启追踪时记录链路
- 工具层：useDependencyTrace.ts 提供便捷的追踪数据访问接口

```mermaid
graph TB
subgraph "组件层"
FD["FormDebugger.tsx"]
end
subgraph "状态层"
TS["traceSlice.ts"]
FS["formSlice.ts"]
end
subgraph "引擎层"
MW["middleware.ts"]
DG["dependency-graph.ts"]
CE["condition-evaluator.ts"]
AX["action-executor.ts"]
SC["scheduler.ts"]
end
subgraph "工具层"
UDT["useDependencyTrace.ts"]
end
FD --> TS
FD --> FS
FD --> UDT
MW --> DG
MW --> CE
MW --> AX
MW --> SC
MW --> TS
UDT --> TS
```

**图表来源**
- [FormDebugger.tsx:16-125](file://src/components/FormDebugger.tsx#L16-L125)
- [traceSlice.ts:17-44](file://src/store/traceSlice.ts#L17-L44)
- [formSlice.ts:18-160](file://src/store/formSlice.ts#L18-L160)
- [middleware.ts:38-116](file://src/store/middleware.ts#L38-L116)
- [dependency-graph.ts:8-224](file://src/engine/dependency-graph.ts#L8-L224)
- [condition-evaluator.ts:7-176](file://src/engine/condition-evaluator.ts#L7-L176)
- [action-executor.ts:25-125](file://src/engine/action-executor.ts#L25-L125)
- [scheduler.ts:10-101](file://src/engine/scheduler.ts#L10-L101)
- [useDependencyTrace.ts:9-27](file://src/hooks/useDependencyTrace.ts#L9-L27)

**章节来源**
- [FormDebugger.tsx:16-125](file://src/components/FormDebugger.tsx#L16-L125)
- [traceSlice.ts:17-44](file://src/store/traceSlice.ts#L17-L44)
- [formSlice.ts:18-160](file://src/store/formSlice.ts#L18-L160)
- [middleware.ts:38-116](file://src/store/middleware.ts#L38-L116)
- [useDependencyTrace.ts:9-27](file://src/hooks/useDependencyTrace.ts#L9-L27)

## 核心组件
- 调试面板组件：提供固定悬浮窗样式，支持开关追踪、清空记录、折叠展开；以折叠面板形式展示“执行链路”“字段值”“字段 Meta”
- 追踪记录模型：TraceRecord 描述一次规则执行的完整信息，包括触发字段、规则、条件结果、执行动作、影响字段与耗时
- 追踪状态管理：traceSlice 管理追踪记录数组、开关与最大记录数，仅在开发环境默认开启
- 追踪中间件：middleware 在 form/setValue 动作后触发规则评估与动作执行，并在开启追踪时写入 TraceRecord
- 追踪 Hook：useDependencyTrace 提供便捷查询接口，按字段或最近 N 条记录过滤

**章节来源**
- [FormDebugger.tsx:16-152](file://src/components/FormDebugger.tsx#L16-L152)
- [types.ts:178-190](file://src/engine/types.ts#L178-L190)
- [traceSlice.ts:17-44](file://src/store/traceSlice.ts#L17-L44)
- [middleware.ts:38-116](file://src/store/middleware.ts#L38-L116)
- [useDependencyTrace.ts:9-27](file://src/hooks/useDependencyTrace.ts#L9-L27)

## 架构总览
FormDebugger 的工作流围绕“字段值变更 → 规则评估 → 动作执行 → 状态更新 → 追踪记录”的闭环展开。其核心流程如下：

```mermaid
sequenceDiagram
participant U as "用户"
participant FR as "FormRenderer"
participant MW as "联动中间件(middleware.ts)"
participant DG as "依赖图(dependency-graph.ts)"
participant CE as "条件求值(condition-evaluator.ts)"
participant SC as "调度器(scheduler.ts)"
participant AX as "动作执行器(action-executor.ts)"
participant FS as "表单状态(formSlice.ts)"
participant TS as "追踪状态(traceSlice.ts)"
participant FD as "调试面板(FormDebugger.tsx)"
U->>FR : 修改字段值
FR->>FS : 分发 form/setValue
FS-->>MW : 触发中间件监听
MW->>DG : 查询受影响规则
MW->>CE : 评估规则条件
CE-->>MW : 返回条件结果
MW->>SC : 入队动作(带防抖)
SC->>AX : 批量执行动作
AX->>FS : 更新表单值/元信息
MW->>TS : 写入 TraceRecord(若追踪开启)
TS-->>FD : 订阅追踪记录
FD-->>U : 展示执行链路/字段值/Meta
```

**图表来源**
- [middleware.ts:38-116](file://src/store/middleware.ts#L38-L116)
- [dependency-graph.ts:58-70](file://src/engine/dependency-graph.ts#L58-L70)
- [condition-evaluator.ts:7-26](file://src/engine/condition-evaluator.ts#L7-L26)
- [scheduler.ts:27-87](file://src/engine/scheduler.ts#L27-L87)
- [action-executor.ts:38-47](file://src/engine/action-executor.ts#L38-L47)
- [formSlice.ts:35-101](file://src/store/formSlice.ts#L35-L101)
- [traceSlice.ts:22-29](file://src/store/traceSlice.ts#L22-L29)
- [FormDebugger.tsx:16-125](file://src/components/FormDebugger.tsx#L16-L125)

## 详细组件分析

### 调试面板组件（FormDebugger）
- 固定悬浮窗：右下角圆形按钮可展开调试面板；支持清空记录、开关追踪、折叠
- 执行链路（时间轴）：展示最近 20 条 TraceRecord，按条件结果着色，显示触发字段、规则 ID、影响字段与耗时
- 字段值与字段 Meta：分别以 JSON 与标签形式展示当前表单值与字段可见性/禁用/必填等元信息

```mermaid
classDiagram
class FormDebugger {
+props : void
+render() : JSX.Element
-collapsed : boolean
-toggleCollapsed() : void
-clearRecords() : void
-setEnabled(enabled : boolean) : void
}
class TraceItem {
+props : { record : TraceRecord }
+render() : JSX.Element
}
FormDebugger --> TraceItem : "渲染每条追踪记录"
```

**图表来源**
- [FormDebugger.tsx:16-152](file://src/components/FormDebugger.tsx#L16-L152)

**章节来源**
- [FormDebugger.tsx:16-152](file://src/components/FormDebugger.tsx#L16-L152)

### 追踪状态与中间件
- 追踪状态：traceSlice 维护 records 数组、enabled 开关与 maxRecords 上限，默认仅在开发环境开启
- 追踪中间件：在 form/setValue 动作后，通过依赖图定位受影响规则，逐条求值条件，选择动作并入队调度器；同时在开启追踪时构造 TraceRecord 并写入状态

```mermaid
flowchart TD
Start(["收到 form/setValue"]) --> GetRules["依赖图查询受影响规则"]
GetRules --> HasRules{"是否有规则?"}
HasRules --> |否| End(["结束"])
HasRules --> |是| Eval["条件求值"]
Eval --> Choose["选择动作(满足/否则)"]
Choose --> Enqueue["调度器入队(含防抖)"]
Enqueue --> MaybeTrace{"追踪开启?"}
MaybeTrace --> |否| End
MaybeTrace --> |是| Build["构造 TraceRecord"]
Build --> Dispatch["分发 addRecord"]
Dispatch --> End
```

**图表来源**
- [middleware.ts:55-116](file://src/store/middleware.ts#L55-L116)
- [dependency-graph.ts:58-70](file://src/engine/dependency-graph.ts#L58-L70)
- [condition-evaluator.ts:7-26](file://src/engine/condition-evaluator.ts#L7-L26)
- [scheduler.ts:27-39](file://src/engine/scheduler.ts#L27-L39)
- [traceSlice.ts:22-29](file://src/store/traceSlice.ts#L22-L29)

**章节来源**
- [traceSlice.ts:17-44](file://src/store/traceSlice.ts#L17-L44)
- [middleware.ts:38-116](file://src/store/middleware.ts#L38-L116)

### 追踪 Hook（useDependencyTrace）
- 提供 records 与 enabled 的读取
- 提供按字段过滤的追踪记录查询与最近 N 条记录查询，便于快速定位特定字段的联动行为

**章节来源**
- [useDependencyTrace.ts:9-27](file://src/hooks/useDependencyTrace.ts#L9-L27)

### 引擎与数据模型
- LinkageRule/Action/ConditionNode：定义规则、动作与条件表达式树
- TraceRecord：记录一次规则执行的完整轨迹
- DependencyGraph：构建触发→规则→目标的依赖图，支持拓扑排序与循环检测
- ConditionEvaluator：递归求值条件表达式树，支持短路与自定义表达式
- ActionExecutor：将动作指令翻译为对表单状态的具体操作
- Scheduler：微任务合并与去重，支持防抖，避免级联联动导致的重复渲染

```mermaid
classDiagram
class DependencyGraph {
-triggerMap : Map
-ruleMap : Map
-targetToSources : Map
+build(rules) : void
+getAffectedRules(fieldId) : LinkageRule[]
+detectCycle() : string[]|null
+topologicalSort() : string[]
+getAllTriggerFields() : string[]
+getDownstreamFields(fieldId) : string[]
}
class ConditionEvaluator {
+evaluateCondition(node, values) : boolean
}
class ActionExecutor {
-context : ActionContext
+setContext(ctx) : void
+execute(actions) : void
}
class Scheduler {
-pendingActions : Action[]
-scheduled : boolean
-debounceTimers : Map
+setDispatcher(fn) : void
+enqueue(actions, debounce?) : void
+clear() : void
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
DependencyGraph --> LinkageRule : "持有"
ConditionEvaluator --> LinkageRule : "求值"
ActionExecutor --> Action : "执行"
Scheduler --> Action : "入队/去重"
TraceRecord --> LinkageRule : "关联"
```

**图表来源**
- [dependency-graph.ts:8-224](file://src/engine/dependency-graph.ts#L8-L224)
- [condition-evaluator.ts:7-176](file://src/engine/condition-evaluator.ts#L7-L176)
- [action-executor.ts:25-125](file://src/engine/action-executor.ts#L25-L125)
- [scheduler.ts:10-101](file://src/engine/scheduler.ts#L10-L101)
- [types.ts:122-190](file://src/engine/types.ts#L122-L190)

**章节来源**
- [types.ts:122-190](file://src/engine/types.ts#L122-L190)
- [dependency-graph.ts:8-224](file://src/engine/dependency-graph.ts#L8-L224)
- [condition-evaluator.ts:7-176](file://src/engine/condition-evaluator.ts#L7-L176)
- [action-executor.ts:25-125](file://src/engine/action-executor.ts#L25-L125)
- [scheduler.ts:10-101](file://src/engine/scheduler.ts#L10-L101)

### 使用方法与界面操作指南
- 在页面中引入 FormDebugger 组件即可启用调试面板
- 顶部开关控制是否记录追踪；清空按钮一键清理历史记录；收起按钮最小化面板
- 执行链路面板展示最近 20 条记录，颜色区分条件满足/不满足；点击可查看规则 ID 与影响字段
- 字段值与字段 Meta 面板实时反映当前表单状态，便于核对联动效果

**章节来源**
- [FormDebugger.tsx:45-125](file://src/components/FormDebugger.tsx#L45-L125)
- [BasicDemo.tsx:152-170](file://src/pages/BasicDemo.tsx#L152-L170)

### 如何分析复杂联动逻辑与依赖关系
- 使用“字段值/Meta”面板确认当前状态是否符合预期
- 在“执行链路”中观察规则执行顺序与条件结果，定位条件表达式或优先级问题
- 使用 useDependencyTrace 按字段筛选相关记录，快速聚焦某字段的联动行为
- 若出现循环联动，可在依赖图中检查触发→目标映射，必要时调整规则或拆分逻辑

**章节来源**
- [useDependencyTrace.ts:16-26](file://src/hooks/useDependencyTrace.ts#L16-L26)
- [dependency-graph.ts:76-125](file://src/engine/dependency-graph.ts#L76-L125)

### 调试信息解读与问题定位技巧
- 条件结果颜色：绿色表示条件满足，红色表示不满足；结合规则 ID 快速定位
- 影响字段集合：关注动作目标字段是否与预期一致
- 耗时指标：duration 反映单次规则评估与动作执行的耗时，可用于识别性能瓶颈
- 追踪上限：默认最多保留 100 条记录，避免内存占用过大

**章节来源**
- [FormDebugger.tsx:130-151](file://src/components/FormDebugger.tsx#L130-L151)
- [traceSlice.ts:11-15](file://src/store/traceSlice.ts#L11-L15)

### 应用场景与最佳实践
- 开发阶段：开启追踪，逐步验证复杂联动逻辑；利用“字段值/Meta”核对状态一致性
- 联调阶段：结合 useDependencyTrace 定位跨字段依赖问题；通过“执行链路”复盘规则顺序
- 上线前：建议关闭追踪或在生产环境禁用，减少状态冗余与潜在性能影响
- 与开发者工具配合：结合 Redux DevTools 观察状态变化，结合浏览器控制台查看引擎日志

**章节来源**
- [traceSlice.ts:13](file://src/store/traceSlice.ts#L13)
- [middleware.ts:100-115](file://src/store/middleware.ts#L100-L115)

## 依赖关系分析
FormDebugger 与引擎、状态、工具层的耦合关系如下：

```mermaid
graph LR
FD["FormDebugger.tsx"] --> TS["traceSlice.ts"]
FD --> FS["formSlice.ts"]
FD --> UDT["useDependencyTrace.ts"]
MW["middleware.ts"] --> DG["dependency-graph.ts"]
MW --> CE["condition-evaluator.ts"]
MW --> AX["action-executor.ts"]
MW --> SC["scheduler.ts"]
MW --> TS
UDT --> TS
```

**图表来源**
- [FormDebugger.tsx:16-125](file://src/components/FormDebugger.tsx#L16-L125)
- [traceSlice.ts:17-44](file://src/store/traceSlice.ts#L17-L44)
- [formSlice.ts:18-160](file://src/store/formSlice.ts#L18-L160)
- [middleware.ts:38-116](file://src/store/middleware.ts#L38-L116)
- [useDependencyTrace.ts:9-27](file://src/hooks/useDependencyTrace.ts#L9-L27)

**章节来源**
- [FormDebugger.tsx:16-125](file://src/components/FormDebugger.tsx#L16-L125)
- [middleware.ts:38-116](file://src/store/middleware.ts#L38-L116)
- [useDependencyTrace.ts:9-27](file://src/hooks/useDependencyTrace.ts#L9-L27)

## 性能考量
- 追踪记录上限：默认最多保留 100 条，避免长期运行导致内存膨胀
- 开发环境默认开启：在开发阶段便于调试，生产环境建议关闭以降低状态写入与渲染成本
- 调度器合并与去重：同一事件循环内多次动作会被合并，减少重复渲染
- 防抖机制：远程请求类动作支持防抖，避免频繁网络请求
- 条件求值短路：AND/OR 支持短路计算，提升大规模条件表达式的求值效率

**章节来源**
- [traceSlice.ts:11-15](file://src/store/traceSlice.ts#L11-L15)
- [scheduler.ts:27-87](file://src/engine/scheduler.ts#L27-L87)
- [condition-evaluator.ts:12-56](file://src/engine/condition-evaluator.ts#L12-L56)

## 故障排查指南
- 无追踪记录：确认追踪开关已开启；确保字段值确实发生变更；检查规则是否启用且触发字段正确
- 条件始终不满足：核对条件表达式语法与字段路径；使用“字段值”面板确认字段值是否符合预期
- 动作未生效：检查动作目标字段是否存在；确认动作类型与 payload 是否正确；查看“执行链路”中的动作集合
- 性能异常：关注 duration 指标；检查是否存在大量规则或深层嵌套条件；考虑拆分规则或优化表达式
- 生产环境异常：确认追踪已关闭或在生产构建中移除调试组件

**章节来源**
- [FormDebugger.tsx:88-101](file://src/components/FormDebugger.tsx#L88-L101)
- [middleware.ts:100-115](file://src/store/middleware.ts#L100-L115)

## 结论
FormDebugger 通过可视化的方式将表单联动的“触发—条件—动作”链路清晰呈现，显著降低了复杂联动逻辑的调试成本。结合依赖图、条件求值器、动作执行器与调度器，开发者可以在不同阶段高效定位问题、验证规则，并在保证性能的前提下完成高质量的表单联动开发。

## 附录
- 与开发者工具配合：使用 Redux DevTools 观察 form/trace 状态变化；使用浏览器控制台查看引擎日志与警告信息
- 最佳实践清单
  - 开发阶段开启追踪，上线前关闭或移除
  - 使用 useDependencyTrace 快速筛选字段相关记录
  - 对复杂条件采用分步验证与注释化命名
  - 合理设置规则优先级与防抖参数