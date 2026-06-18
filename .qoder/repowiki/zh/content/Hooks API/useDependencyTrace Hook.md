# useDependencyTrace Hook API 文档

<cite>
**本文档中引用的文件**
- [useDependencyTrace.ts](file://src/hooks/useDependencyTrace.ts)
- [dependency-graph.ts](file://src/engine/dependency-graph.ts)
- [traceSlice.ts](file://src/store/traceSlice.ts)
- [middleware.ts](file://src/store/middleware.ts)
- [types.ts](file://src/engine/types.ts)
- [FormDebugger.tsx](file://src/components/FormDebugger.tsx)
- [useFormEngine.ts](file://src/hooks/useFormEngine.ts)
- [index.ts](file://src/store/index.ts)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构概览](#架构概览)
5. [详细组件分析](#详细组件分析)
6. [依赖分析](#依赖分析)
7. [性能考虑](#性能考虑)
8. [故障排除指南](#故障排除指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介

useDependencyTrace Hook 是一个专门用于表单联动引擎的依赖追踪工具，它提供了实时监控和调试字段间依赖关系的能力。该Hook能够帮助开发者理解复杂的表单联动逻辑，识别潜在的循环依赖问题，并提供可视化的调试界面来分析字段间的相互影响。

该Hook的核心功能包括：
- 实时追踪字段变化引发的联动规则执行
- 提供依赖图的可视化和交互能力
- 支持按字段过滤和时间范围筛选追踪记录
- 在开发环境中自动启用，在生产环境中智能禁用

## 项目结构

该项目采用模块化架构设计，将表单联动引擎、追踪系统和UI组件分离：

```mermaid
graph TB
subgraph "Hooks 层"
UDT[useDependencyTrace Hook]
UFE[useFormEngine Hook]
end
subgraph "引擎层"
DG[DependencyGraph 依赖图]
CE[ConditionEvaluator 条件求值器]
SCH[Scheduler 调度器]
AE[ActionExecutor 动作执行器]
end
subgraph "存储层"
TS[traceSlice 追踪状态]
FS[formSlice 表单状态]
MW[linkageMiddleware 中间件]
end
subgraph "组件层"
FD[FormDebugger 调试面板]
FR[FormRenderer 表单渲染器]
end
UDT --> TS
UFE --> DG
UFE --> SCH
UFE --> AE
MW --> DG
MW --> TS
FD --> TS
```

**图表来源**
- [useDependencyTrace.ts:1-28](file://src/hooks/useDependencyTrace.ts#L1-L28)
- [useFormEngine.ts:1-100](file://src/hooks/useFormEngine.ts#L1-L100)
- [middleware.ts:1-117](file://src/store/middleware.ts#L1-L117)

**章节来源**
- [useDependencyTrace.ts:1-28](file://src/hooks/useDependencyTrace.ts#L1-L28)
- [index.ts:1-23](file://src/store/index.ts#L1-L23)

## 核心组件

### useDependencyTrace Hook

useDependencyTrace Hook 是一个轻量级的React Hook，负责从Redux状态中提取追踪数据并提供便捷的查询接口。

#### 主要功能
- **数据访问**：提供对追踪记录和追踪状态的读取能力
- **字段过滤**：支持按触发字段或影响字段过滤追踪记录
- **时间筛选**：支持获取最近N条追踪记录
- **状态管理**：暴露追踪开关状态，便于UI控制

#### 返回值结构
Hook返回一个包含以下属性的对象：

| 属性名 | 类型 | 描述 |
|--------|------|------|
| records | TraceRecord[] | 所有追踪记录数组 |
| enabled | boolean | 追踪是否启用的状态 |
| getFieldTraces | (fieldId: string) => TraceRecord[] | 获取与指定字段相关的所有追踪记录 |
| getRecentTraces | (count: number) => TraceRecord[] | 获取最近N条追踪记录 |

**章节来源**
- [useDependencyTrace.ts:9-27](file://src/hooks/useDependencyTrace.ts#L9-L27)

### 追踪记录数据结构

每个追踪记录包含完整的依赖关系信息，用于精确分析字段间的联动行为：

```mermaid
classDiagram
class TraceRecord {
+string id
+number timestamp
+string triggerField
+unknown triggerValue
+LinkageRule rule
+boolean conditionResult
+Action[] executedActions
+string[] affectedFields
+number duration
}
class LinkageRule {
+string id
+string[] trigger
+ConditionNode condition
+Action[] actions
+Action[] elseActions
+number priority
+number debounce
+boolean enabled
}
class Action {
+ActionType type
+string target
+unknown payload
}
TraceRecord --> LinkageRule : "包含"
LinkageRule --> Action : "包含多个"
```

**图表来源**
- [types.ts:179-189](file://src/engine/types.ts#L179-L189)
- [types.ts:122-138](file://src/engine/types.ts#L122-L138)
- [types.ts:113-117](file://src/engine/types.ts#L113-L117)

**章节来源**
- [types.ts:179-189](file://src/engine/types.ts#L179-L189)

## 架构概览

### 追踪系统工作流程

```mermaid
sequenceDiagram
participant User as 用户操作
participant Store as Redux Store
participant MW as 联动中间件
participant DG as 依赖图
participant CE as 条件求值器
participant SCH as 调度器
participant AE as 动作执行器
participant TS as 追踪切片
User->>Store : 触发字段值变更
Store->>MW : form/setValue 动作
MW->>DG : 查询受影响规则
DG-->>MW : 返回规则列表
MW->>CE : 评估条件表达式
CE-->>MW : 返回条件结果
MW->>SCH : 入队动作执行
SCH->>AE : 执行动作
AE->>Store : 更新表单状态
MW->>TS : 创建追踪记录
TS-->>User : 触发UI重新渲染
```

**图表来源**
- [middleware.ts:38-116](file://src/store/middleware.ts#L38-L116)
- [useDependencyTrace.ts:9-27](file://src/hooks/useDependencyTrace.ts#L9-L27)

### 追踪状态管理

追踪系统的状态管理采用Redux Toolkit设计模式：

```mermaid
flowchart TD
Start([应用启动]) --> Init[初始化追踪状态]
Init --> DevCheck{检查NODE_ENV}
DevCheck --> |development| Enable[启用追踪]
DevCheck --> |production| Disable[禁用追踪]
Enable --> UserToggle{用户切换追踪}
Disable --> UserToggle
UserToggle --> Toggle[更新追踪状态]
Toggle --> AddRecord[添加追踪记录]
AddRecord --> LimitCheck{检查记录数量}
LimitCheck --> |超过限制| Slice[截断历史记录]
LimitCheck --> |正常| Done[完成]
Slice --> Done
```

**图表来源**
- [traceSlice.ts:11-15](file://src/store/traceSlice.ts#L11-L15)
- [traceSlice.ts:22-29](file://src/store/traceSlice.ts#L22-L29)

**章节来源**
- [traceSlice.ts:11-15](file://src/store/traceSlice.ts#L11-L15)
- [traceSlice.ts:22-29](file://src/store/traceSlice.ts#L22-L29)

## 详细组件分析

### 依赖图构建与分析

DependencyGraph类是整个追踪系统的核心数据结构，它维护了字段间的依赖关系：

#### 关键特性
- **有向图结构**：节点表示字段ID，边表示触发关系
- **快速查询**：O(1)时间复杂度查找特定字段的受影响规则
- **循环检测**：使用DFS算法检测循环依赖
- **拓扑排序**：确保字段处理的正确顺序

#### 数据结构设计

```mermaid
classDiagram
class DependencyGraph {
-Map~string, Set~string~~ triggerMap
-Map~string, LinkageRule~ ruleMap
-Map~string, Set~string~~ targetToSources
+build(rules : LinkageRule[])
+getAffectedRules(fieldId : string) LinkageRule[]
+detectCycle() string[] | null
+topologicalSort() string[]
+getAllTriggerFields() string[]
+getDownstreamFields(fieldId : string) string[]
}
class LinkageRule {
+string id
+string[] trigger
+ConditionNode condition
+Action[] actions
+Action[] elseActions
+number priority
+number debounce
+boolean enabled
}
DependencyGraph --> LinkageRule : "管理多个"
```

**图表来源**
- [dependency-graph.ts:8-52](file://src/engine/dependency-graph.ts#L8-L52)
- [types.ts:122-138](file://src/engine/types.ts#L122-L138)

**章节来源**
- [dependency-graph.ts:8-52](file://src/engine/dependency-graph.ts#L8-L52)

### 追踪记录生成机制

追踪记录的生成过程体现了完整的依赖追踪生命周期：

#### 生成时机
- 仅在字段值发生变更时触发
- 通过Redux中间件监听form/setValue动作
- 自动跳过未启用的规则和无匹配的条件

#### 信息完整性
追踪记录包含了分析依赖关系所需的所有关键信息：
- **触发信息**：触发字段ID和值
- **规则信息**：完整规则定义和条件求值结果
- **执行信息**：实际执行的动作列表
- **影响范围**：受影响的字段集合
- **性能指标**：执行耗时统计

**章节来源**
- [middleware.ts:55-116](file://src/store/middleware.ts#L55-L116)

### 调试面板集成

FormDebugger组件提供了可视化的依赖追踪界面：

#### 功能特性
- **实时显示**：基于Redux状态自动更新
- **交互控制**：支持开启/关闭追踪、清空记录
- **分组展示**：按字段值、字段Meta、追踪记录分组
- **颜色编码**：条件满足/不满足的不同视觉反馈

#### 展示内容
- **追踪记录列表**：最近20条记录的时间线展示
- **字段状态**：当前表单值和字段元信息
- **条件可视化**：规则ID和受影响字段的标签展示

**章节来源**
- [FormDebugger.tsx:16-152](file://src/components/FormDebugger.tsx#L16-L152)

## 依赖分析

### 组件耦合关系

```mermaid
graph LR
subgraph "外部依赖"
RT[React]
RTK[Redux Toolkit]
AntD[Ant Design]
end
subgraph "内部模块"
UDT[useDependencyTrace]
TS[traceSlice]
MW[linkageMiddleware]
DG[DependencyGraph]
FD[FormDebugger]
end
RT --> UDT
RTK --> TS
RTK --> MW
AntD --> FD
UDT --> TS
MW --> DG
MW --> TS
FD --> TS
```

**图表来源**
- [useDependencyTrace.ts:1-3](file://src/hooks/useDependencyTrace.ts#L1-L3)
- [FormDebugger.tsx:1-11](file://src/components/FormDebugger.tsx#L1-L11)

### 环境差异行为

追踪系统在不同环境中有不同的行为策略：

#### 开发环境（development）
- **自动启用**：追踪功能默认开启
- **详细记录**：保存完整的追踪信息
- **性能监控**：包含执行耗时统计

#### 生产环境（production）
- **自动禁用**：追踪功能默认关闭
- **性能优化**：避免不必要的计算开销
- **内存保护**：防止追踪数据占用过多内存

**章节来源**
- [traceSlice.ts:13](file://src/store/traceSlice.ts#L13)

## 性能考虑

### 内存管理策略

追踪系统采用了多种内存优化技术：

1. **记录数量限制**：默认最多保留100条记录
2. **自动截断**：超出限制时自动删除最旧的记录
3. **条件检查**：在禁用状态下不进行任何记录操作

### 时间复杂度分析

- **getFieldTraces**：O(n)时间复杂度，n为记录总数
- **getRecentTraces**：O(k)时间复杂度，k为请求的记录数
- **依赖图查询**：O(1)时间复杂度，基于预构建的索引

### 最佳实践建议

1. **合理使用追踪**：仅在开发阶段启用追踪功能
2. **定期清理**：及时清空历史记录以释放内存
3. **批量操作**：避免在同一操作中频繁触发大量字段变更
4. **条件优化**：合理设置规则优先级，减少不必要的重复计算

## 故障排除指南

### 常见问题诊断

#### 问题1：追踪记录为空
**症状**：getFieldTraces返回空数组
**可能原因**：
- 追踪功能未启用
- 字段ID不匹配
- 规则未触发

**解决方案**：
- 检查追踪开关状态
- 验证字段ID的正确性
- 确认规则条件是否满足

#### 问题2：循环依赖警告
**症状**：控制台出现循环依赖警告
**可能原因**：
- 规则间存在相互依赖
- 递归调用链路过长

**解决方案**：
- 重构规则设计，消除循环依赖
- 使用更明确的触发条件
- 调整规则优先级

#### 问题3：性能问题
**症状**：页面响应缓慢
**可能原因**：
- 追踪记录过多
- 规则执行过于频繁
- 复杂的条件表达式

**解决方案**：
- 清空历史记录
- 优化规则设计
- 简化条件表达式

### 调试技巧

#### 快速定位问题
1. **使用getFieldTraces**：按字段过滤追踪记录
2. **检查条件结果**：确认条件表达式的求值结果
3. **分析执行顺序**：查看受影响字段的处理顺序

#### 性能分析
1. **监控执行耗时**：关注duration字段
2. **识别热点规则**：找出执行频率最高的规则
3. **优化条件求值**：简化复杂的条件表达式

**章节来源**
- [useDependencyTrace.ts:17-25](file://src/hooks/useDependencyTrace.ts#L17-L25)
- [FormDebugger.tsx:88-102](file://src/components/FormDebugger.tsx#L88-L102)

## 结论

useDependencyTrace Hook为表单联动引擎提供了强大的依赖追踪能力。通过实时监控字段间的相互影响，开发者可以更好地理解和调试复杂的表单联动逻辑。该Hook的设计充分考虑了性能和可用性，在开发环境中提供丰富的调试信息，在生产环境中保持最佳性能表现。

主要优势包括：
- **直观的API设计**：简单易用的查询接口
- **完整的数据覆盖**：包含依赖关系的全部关键信息
- **智能的环境适配**：自动适应不同部署环境
- **优秀的性能表现**：高效的内存管理和查询性能

## 附录

### 使用示例

#### 基本使用模式
```typescript
// 在组件中使用
const { records, enabled, getFieldTraces, getRecentTraces } = useDependencyTrace();

// 获取特定字段的追踪记录
const nameTraces = getFieldTraces('userName');

// 获取最近10条记录
const recentTraces = getRecentTraces(10);
```

#### 高级调试场景
```typescript
// 分析字段联动逻辑
const analyzeFieldDependencies = (fieldId: string) => {
  const traces = getFieldTraces(fieldId);
  
  traces.forEach(trace => {
    console.log(`触发字段: ${trace.triggerField}`);
    console.log(`规则ID: ${trace.rule.id}`);
    console.log(`受影响字段: ${trace.affectedFields.join(', ')}`);
    console.log(`执行耗时: ${trace.duration}ms`);
  });
};

// 识别循环依赖
const detectCircularDependencies = () => {
  const graph = new DependencyGraph();
  // ... 构建依赖图
  
  const cycle = graph.detectCycle();
  if (cycle) {
    console.warn('发现循环依赖:', cycle.join(' -> '));
  }
};
```

### 最佳实践清单

1. **开发阶段**：始终启用追踪功能
2. **生产阶段**：确保追踪功能自动禁用
3. **规则设计**：避免循环依赖，保持规则简洁
4. **性能监控**：定期检查执行耗时和内存使用
5. **错误处理**：妥善处理条件求值异常
6. **数据清理**：定期清理历史追踪记录