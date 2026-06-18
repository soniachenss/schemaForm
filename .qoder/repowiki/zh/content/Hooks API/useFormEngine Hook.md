# useFormEngine Hook API 文档

<cite>
**本文档引用的文件**
- [useFormEngine.ts](file://src/hooks/useFormEngine.ts)
- [types.ts](file://src/engine/types.ts)
- [dependency-graph.ts](file://src/engine/dependency-graph.ts)
- [scheduler.ts](file://src/engine/scheduler.ts)
- [action-executor.ts](file://src/engine/action-executor.ts)
- [schema-parser.ts](file://src/engine/schema-parser.ts)
- [condition-evaluator.ts](file://src/engine/condition-evaluator.ts)
- [middleware.ts](file://src/store/middleware.ts)
- [formSlice.ts](file://src/store/formSlice.ts)
- [FormRenderer.tsx](file://src/components/FormRenderer.tsx)
- [BasicDemo.tsx](file://src/pages/BasicDemo.tsx)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构概览](#项目结构概览)
3. [核心组件架构](#核心组件架构)
4. [Hook API 参考](#hook-api-参考)
5. [配置参数详解](#配置参数详解)
6. [内部工作流程](#内部工作流程)
7. [使用示例](#使用示例)
8. [生命周期管理](#生命周期管理)
9. [性能优化建议](#性能优化建议)
10. [故障排除指南](#故障排除指南)
11. [总结](#总结)

## 简介

useFormEngine Hook 是一个强大的表单联动引擎，基于 TCA（Trigger-Condition-Action）模型设计，提供了完整的表单状态管理、联动规则执行和依赖关系处理能力。该 Hook 将复杂的表单联动逻辑封装在一个易于使用的接口中，开发者只需提供配置即可获得完整的联动功能。

## 项目结构概览

```mermaid
graph TB
subgraph "Hook 层"
Hook[useFormEngine Hook]
end
subgraph "引擎层"
Graph[DependencyGraph 依赖图]
Scheduler[Scheduler 调度器]
Executor[ActionExecutor 执行器]
Parser[SchemaParser 解析器]
Evaluator[ConditionEvaluator 条件求值器]
end
subgraph "状态管理层"
Middleware[Redux 中间件]
FormSlice[FormSlice 状态管理]
end
subgraph "UI 层"
Renderer[FormRenderer 渲染器]
Components[FieldComponents 字段组件]
end
Hook --> Graph
Hook --> Scheduler
Hook --> Executor
Hook --> Parser
Scheduler --> Executor
Middleware --> Graph
Middleware --> Evaluator
FormSlice --> Components
Renderer --> FormSlice
```

**图表来源**
- [useFormEngine.ts:15-99](file://src/hooks/useFormEngine.ts#L15-L99)
- [middleware.ts:38-116](file://src/store/middleware.ts#L38-L116)

## 核心组件架构

### 表单引擎核心组件

```mermaid
classDiagram
class DependencyGraph {
+build(rules : LinkageRule[])
+getAffectedRules(fieldId : string) LinkageRule[]
+detectCycle() string[] | null
+topologicalSort() string[]
+getAllTriggerFields() string[]
+getDownstreamFields(fieldId : string) string[]
}
class Scheduler {
-pendingActions : Action[]
-scheduled : boolean
-dispatcher : ActionDispatcher
-debounceTimers : Map~string, Timeout~
+setDispatcher(dispatcher : ActionDispatcher)
+enqueue(actions : Action[], debounce? : number)
+clear()
-flush()
-enqueueWithDebounce(actions : Action[], delay : number)
}
class ActionExecutor {
-context : ActionContext
+setContext(context : ActionContext)
+execute(actions : Action[])
-executeSingle(action : Action)
-handleFetchOptions(action : Action)
}
class SchemaParser {
+extractDefaultValues(fields : FieldSchema[]) Record~string, unknown~
+extractFieldMeta(fields : FieldSchema[]) Record~string, FieldMeta~
+flattenFields(fields : FieldSchema[]) Map~string, FieldSchema~
+validate(config : FormConfig) string[]
}
class ConditionEvaluator {
+evaluateCondition(node : ConditionNode, formValues : Record~string, unknown~) boolean
-evaluateAnd(children : ConditionNode[], formValues : Record~string, unknown~) boolean
-evaluateOr(children : ConditionNode[], formValues : Record~string, unknown~) boolean
-evaluateCompare(field : string, operator : Operator, value : unknown, formValues : Record~string, unknown~) boolean
-evaluateExpression(expr : string, formValues : Record~string, unknown~) boolean
}
DependencyGraph --> LinkageRule : "管理"
Scheduler --> ActionExecutor : "调度"
ActionExecutor --> ActionContext : "执行"
SchemaParser --> FormConfig : "解析"
ConditionEvaluator --> ConditionNode : "求值"
```

**图表来源**
- [dependency-graph.ts:8-224](file://src/engine/dependency-graph.ts#L8-L224)
- [scheduler.ts:10-101](file://src/engine/scheduler.ts#L10-L101)
- [action-executor.ts:25-125](file://src/engine/action-executor.ts#L25-L125)
- [schema-parser.ts:7-122](file://src/engine/schema-parser.ts#L7-L122)
- [condition-evaluator.ts:7-176](file://src/engine/condition-evaluator.ts#L7-L176)

## Hook API 参考

### 函数签名

```typescript
export function useFormEngine(config: FormConfig): {
  resetForm: () => void;
}
```

### 参数说明

| 参数名 | 类型 | 必需 | 描述 |
|--------|------|------|------|
| config | FormConfig | 是 | 表单配置对象，包含字段定义、联动规则等 |

### 返回值

| 方法名 | 类型 | 描述 |
|--------|------|------|
| resetForm | () => void | 重置表单到初始状态的方法 |

### FormConfig 类型定义

```mermaid
classDiagram
class FormConfig {
+id : string
+title : string
+description? : string
+fields : FieldSchema[]
+rules : LinkageRule[]
+layout? : LayoutConfig
}
class FieldSchema {
+id : string
+type : FieldType
+label : string
+defaultValue? : unknown
+placeholder? : string
+options? : FieldOption[]
+props? : Record~string, unknown~
+children? : FieldSchema[]
+validation? : ValidationRule[]
}
class LinkageRule {
+id : string
+trigger : string[]
+condition : ConditionNode
+actions : Action[]
+elseActions? : Action[]
+priority? : number
+debounce? : number
+enabled? : boolean
}
FormConfig --> FieldSchema : "包含多个"
FormConfig --> LinkageRule : "包含多个"
FieldSchema --> ValidationRule : "可选"
```

**图表来源**
- [types.ts:142-156](file://src/engine/types.ts#L142-L156)
- [types.ts:24-35](file://src/engine/types.ts#L24-L35)
- [types.ts:122-138](file://src/engine/types.ts#L122-L138)

**章节来源**
- [useFormEngine.ts:15-99](file://src/hooks/useFormEngine.ts#L15-L99)
- [types.ts:142-156](file://src/engine/types.ts#L142-L156)

## 配置参数详解

### 字段类型系统

表单引擎支持多种字段类型，每种类型都有特定的行为和配置选项：

| 字段类型 | 描述 | 特殊属性 |
|----------|------|----------|
| input | 文本输入框 | placeholder, defaultValue |
| textarea | 多行文本框 | placeholder, defaultValue |
| select | 下拉选择框 | options, defaultValue |
| radio | 单选按钮组 | options, defaultValue |
| checkbox | 复选框 | defaultValue |
| number | 数字输入框 | placeholder, defaultValue |
| date | 日期选择器 | placeholder, defaultValue |
| switch | 开关 | defaultValue |
| array | 数组字段 | children, defaultValue |
| group | 分组容器 | children |

### 验证规则配置

```mermaid
classDiagram
class ValidationRule {
+type : 'required' | 'min' | 'max' | 'pattern' | 'custom'
+value? : unknown
+message : string
}
class FieldSchema {
+validation? : ValidationRule[]
}
FieldSchema --> ValidationRule : "可选数组"
```

**图表来源**
- [types.ts:37-42](file://src/engine/types.ts#L37-L42)
- [types.ts:24-35](file://src/engine/types.ts#L24-L35)

### 联动规则配置

联动规则采用 TCA（Trigger-Condition-Action）模式：

```mermaid
flowchart TD
Trigger[触发字段] --> Condition[条件表达式]
Condition --> Decision{条件结果}
Decision --> |true| Actions[执行动作]
Decision --> |false| ElseActions[执行else动作]
Actions --> Target[目标字段]
ElseActions --> Target
Target --> Effect[字段效果]
```

**图表来源**
- [types.ts:122-138](file://src/engine/types.ts#L122-L138)

**章节来源**
- [types.ts:3-14](file://src/engine/types.ts#L3-L14)
- [types.ts:37-42](file://src/engine/types.ts#L37-L42)
- [types.ts:122-138](file://src/engine/types.ts#L122-L138)

## 内部工作流程

### 初始化流程

```mermaid
sequenceDiagram
participant Component as 组件
participant Hook as useFormEngine
participant Parser as SchemaParser
participant Store as Redux Store
participant Graph as DependencyGraph
participant Scheduler as Scheduler
participant Executor as ActionExecutor
Component->>Hook : 调用 Hook(config)
Hook->>Parser : validate(config)
Parser-->>Hook : 验证结果
Hook->>Parser : extractDefaultValues(config.fields)
Parser-->>Hook : 默认值
Hook->>Parser : extractFieldMeta(config.fields)
Parser-->>Hook : 字段元数据
Hook->>Store : dispatch(initForm)
Hook->>Graph : new DependencyGraph()
Hook->>Graph : build(config.rules)
Graph->>Graph : detectCycle()
Hook->>Scheduler : new Scheduler()
Hook->>Executor : new ActionExecutor()
Hook->>Executor : setContext(context)
Hook->>Scheduler : setDispatcher(executor.execute)
Hook->>Store : setEngineInstances()
Note over Hook : 初始化完成
```

**图表来源**
- [useFormEngine.ts:23-90](file://src/hooks/useFormEngine.ts#L23-L90)
- [schema-parser.ts:84-121](file://src/engine/schema-parser.ts#L84-L121)

### 联动执行流程

```mermaid
sequenceDiagram
participant User as 用户
participant Store as Redux Store
participant Middleware as 联动中间件
participant Graph as DependencyGraph
participant Evaluator as ConditionEvaluator
participant Scheduler as Scheduler
participant Executor as ActionExecutor
User->>Store : dispatch(setValue)
Store->>Middleware : 触发联动
Middleware->>Graph : getAffectedRules(fieldId)
Graph-->>Middleware : 影响的规则列表
Middleware->>Evaluator : evaluateCondition(condition)
Evaluator-->>Middleware : 条件结果
Middleware->>Scheduler : enqueue(actions, debounce)
Scheduler->>Scheduler : 合并去重
Scheduler->>Executor : execute(mergedActions)
Executor->>Store : dispatch(field actions)
Store-->>User : 更新UI
```

**图表来源**
- [middleware.ts:55-116](file://src/store/middleware.ts#L55-L116)
- [dependency-graph.ts:58-70](file://src/engine/dependency-graph.ts#L58-L70)
- [condition-evaluator.ts:7-26](file://src/engine/condition-evaluator.ts#L7-L26)

### 生命周期管理

```mermaid
flowchart TD
Mount[组件挂载] --> Init[初始化引擎]
Init --> Ready[引擎就绪]
Ready --> UserInput[用户输入]
UserInput --> Trigger[触发联动]
Trigger --> Process[处理规则]
Process --> Update[更新状态]
Update --> Render[重新渲染]
Render --> UserInput
Mount --> Cleanup[组件卸载]
Cleanup --> Clear[清理调度器]
Clear --> Unmount[完全卸载]
Ready --> Cleanup
```

**图表来源**
- [useFormEngine.ts:87-90](file://src/hooks/useFormEngine.ts#L87-L90)
- [scheduler.ts:92-99](file://src/engine/scheduler.ts#L92-L99)

**章节来源**
- [useFormEngine.ts:23-90](file://src/hooks/useFormEngine.ts#L23-L90)
- [middleware.ts:38-50](file://src/store/middleware.ts#L38-L50)

## 使用示例

### 基础使用方式

```typescript
// 在组件中使用 useFormEngine Hook
const MyForm: React.FC = () => {
  const config = {
    id: 'my-form',
    title: '我的表单',
    fields: [
      {
        id: 'userType',
        type: 'select',
        label: '用户类型',
        options: [
          { label: '个人', value: 'personal' },
          { label: '企业', value: 'enterprise' }
        ]
      }
    ],
    rules: [
      {
        id: 'user-type-rule',
        trigger: ['userType'],
        condition: {
          type: 'compare',
          field: 'userType',
          operator: 'equals',
          value: 'enterprise'
        },
        actions: [
          { type: 'setVisible', target: 'companyName', payload: true }
        ]
      }
    ]
  };

  const { resetForm } = useFormEngine(config);

  return (
    <div>
      <button onClick={resetForm}>重置表单</button>
      <FormRenderer config={config} />
    </div>
  );
};
```

### 完整示例应用

查看完整的基础演示应用，了解如何在实际项目中使用表单联动引擎：

**章节来源**
- [BasicDemo.tsx:13-150](file://src/pages/BasicDemo.tsx#L13-L150)
- [FormRenderer.tsx:19-42](file://src/components/FormRenderer.tsx#L19-L42)

## 生命周期管理

### 清理机制

useFormEngine Hook 提供了完整的生命周期管理：

1. **初始化阶段**：验证配置、解析默认值、构建依赖图、创建调度器
2. **运行阶段**：监听用户输入、执行联动规则、更新表单状态
3. **清理阶段**：清除调度器队列、取消防抖定时器

### 内存管理

```mermaid
flowchart TD
Init[初始化] --> Running[运行中]
Running --> UserInput[用户输入]
UserInput --> Process[处理中]
Process --> Update[状态更新]
Update --> Running
Running --> Cleanup[清理]
Cleanup --> ClearQueue[清空队列]
ClearQueue --> ClearTimers[清除定时器]
ClearTimers --> ClearRefs[清理引用]
ClearRefs --> Unmounted[卸载完成]
```

**图表来源**
- [useFormEngine.ts:87-90](file://src/hooks/useFormEngine.ts#L87-L90)
- [scheduler.ts:92-99](file://src/engine/scheduler.ts#L92-L99)

**章节来源**
- [useFormEngine.ts:87-90](file://src/hooks/useFormEngine.ts#L87-L90)
- [scheduler.ts:92-99](file://src/engine/scheduler.ts#L92-L99)

## 性能优化建议

### 1. 防抖优化

对于需要远程请求的联动规则，合理设置防抖延迟：

```typescript
const rules = [
  {
    id: 'remote-fetch-rule',
    trigger: ['searchKeyword'],
    condition: {
      type: 'compare',
      field: 'searchKeyword',
      operator: 'notNull',
      value: null
    },
    actions: [
      { 
        type: 'fetchOptions', 
        target: 'resultList',
        payload: { url: '/api/search' }
      }
    ],
    debounce: 300 // 300ms 防抖
  }
];
```

### 2. 优先级管理

为规则设置合适的优先级，避免不必要的重复计算：

```typescript
const rules = [
  {
    id: 'high-priority-rule',
    trigger: ['importantField'],
    condition: { /* ... */ },
    actions: [/* ... */],
    priority: 100 // 高优先级
  },
  {
    id: 'low-priority-rule',
    trigger: ['less-important-field'],
    condition: { /* ... */ },
    actions: [/* ... */],
    priority: 10 // 低优先级
  }
];
```

### 3. 循环依赖检测

引擎内置循环依赖检测机制，自动警告潜在的循环问题：

```mermaid
flowchart TD
Build[构建依赖图] --> Detect[检测循环]
Detect --> HasCycle{发现循环?}
HasCycle --> |是| Warn[输出警告]
HasCycle --> |否| Continue[继续执行]
Warn --> Continue
```

**图表来源**
- [dependency-graph.ts:76-125](file://src/engine/dependency-graph.ts#L76-L125)

**章节来源**
- [scheduler.ts:28-63](file://src/engine/scheduler.ts#L28-L63)
- [dependency-graph.ts:76-125](file://src/engine/dependency-graph.ts#L76-L125)

## 故障排除指南

### 常见配置错误

#### 1. 字段 ID 重复

**问题**：同一个表单中存在重复的字段 ID

**解决方案**：确保每个字段 ID 在表单范围内唯一

#### 2. 规则引用未知字段

**问题**：联动规则引用了不存在的字段

**解决方案**：检查规则中的 trigger 和 target 字段是否存在于字段定义中

#### 3. 循环依赖

**问题**：字段之间的联动形成了循环引用

**解决方案**：重构联动逻辑，打破循环依赖关系

### 调试技巧

#### 启用追踪日志

```typescript
// 在开发环境中启用联动追踪
dispatch(traceActions.enable());
```

#### 检查引擎状态

```typescript
// 检查当前的依赖图状态
console.log('触发字段:', graph.getAllTriggerFields());
console.log('规则数量:', graph.getAllRules().length);
```

### 性能问题诊断

#### 1. 过多的联动规则

**症状**：表单响应缓慢

**解决**：合并相似的联动规则，减少规则数量

#### 2. 缺乏防抖

**症状**：频繁的远程请求

**解决**：为远程请求类型的联动规则添加适当的防抖延迟

**章节来源**
- [schema-parser.ts:84-121](file://src/engine/schema-parser.ts#L84-L121)
- [dependency-graph.ts:76-125](file://src/engine/dependency-graph.ts#L76-L125)
- [middleware.ts:100-116](file://src/store/middleware.ts#L100-L116)

## 总结

useFormEngine Hook 提供了一个完整、高效且易于使用的表单联动解决方案。通过 TCA 模型和依赖图机制，它能够处理复杂的表单联动场景，同时保持良好的性能和可维护性。

### 主要特性

1. **完整的 TCA 支持**：基于触发器-条件-动作的联动模型
2. **智能依赖管理**：自动构建依赖图，检测循环依赖
3. **高性能调度**：微任务合并和防抖机制
4. **灵活的配置**：支持多种字段类型和验证规则
5. **完善的生命周期管理**：自动清理和资源管理

### 最佳实践

1. **合理设计联动规则**：避免复杂的循环依赖
2. **优化性能**：使用防抖和优先级管理
3. **充分测试**：利用追踪功能进行调试
4. **渐进式开发**：从小规模规则开始，逐步扩展

通过遵循这些指导原则，开发者可以充分利用 useFormEngine Hook 的强大功能，构建出高质量的动态表单应用。