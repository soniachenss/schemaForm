import React from 'react';
import { Typography, Divider } from 'antd';
import { FormRenderer } from '../components/FormRenderer';
import { FormDebugger } from '../components/FormDebugger';
import { FormConfig } from '../engine/types';

const { Title, Paragraph } = Typography;

/**
 * 动态问卷演示
 * 场景：问卷类型切换、答案联动、数组字段、20+ 条件组合
 */
const questionnaireConfig: FormConfig = {
  id: 'questionnaire-demo',
  title: '动态问卷',
  layout: { type: 'horizontal', labelCol: 6, wrapperCol: 18 },
  fields: [
    {
      id: 'surveyType',
      type: 'radio',
      label: '问卷类型',
      options: [
        { label: '客户满意度', value: 'satisfaction' },
        { label: '产品反馈', value: 'product' },
        { label: '员工调研', value: 'employee' },
      ],
    },
    // 客户满意度专属字段
    {
      id: 'serviceRating',
      type: 'select',
      label: '服务评分',
      options: [
        { label: '非常满意 (5)', value: 5 },
        { label: '满意 (4)', value: 4 },
        { label: '一般 (3)', value: 3 },
        { label: '不满意 (2)', value: 2 },
        { label: '非常不满意 (1)', value: 1 },
      ],
    },
    {
      id: 'dissatisfactionReason',
      type: 'checkbox',
      label: '不满意原因',
      options: [
        { label: '响应速度慢', value: 'slow' },
        { label: '态度不好', value: 'attitude' },
        { label: '问题未解决', value: 'unresolved' },
        { label: '沟通不清晰', value: 'unclear' },
        { label: '其他', value: 'other' },
      ],
    },
    {
      id: 'otherReason',
      type: 'textarea',
      label: '其他原因',
      placeholder: '请详细描述...',
    },
    // 产品反馈专属字段
    {
      id: 'productName',
      type: 'select',
      label: '产品名称',
      options: [
        { label: '产品A', value: 'productA' },
        { label: '产品B', value: 'productB' },
        { label: '产品C', value: 'productC' },
      ],
    },
    {
      id: 'featureRequest',
      type: 'textarea',
      label: '功能建议',
      placeholder: '请输入你希望新增的功能...',
    },
    {
      id: 'bugReport',
      type: 'switch',
      label: '是否有Bug要反馈',
    },
    {
      id: 'bugDescription',
      type: 'textarea',
      label: 'Bug描述',
      placeholder: '请详细描述Bug的复现步骤...',
    },
    // 员工调研专属字段
    {
      id: 'department',
      type: 'select',
      label: '所属部门',
      options: [
        { label: '研发', value: 'dev' },
        { label: '产品', value: 'product' },
        { label: '设计', value: 'design' },
        { label: '运营', value: 'operation' },
        { label: '市场', value: 'marketing' },
      ],
    },
    {
      id: 'workYears',
      type: 'number',
      label: '工作年限',
      placeholder: '请输入工作年限',
    },
    {
      id: 'satisfaction',
      type: 'radio',
      label: '工作满意度',
      options: [
        { label: '非常满意', value: 'very_satisfied' },
        { label: '满意', value: 'satisfied' },
        { label: '一般', value: 'neutral' },
        { label: '不满意', value: 'dissatisfied' },
      ],
    },
    {
      id: 'leaveIntention',
      type: 'radio',
      label: '离职意向',
      options: [
        { label: '无', value: 'no' },
        { label: '考虑中', value: 'considering' },
        { label: '已决定', value: 'decided' },
      ],
    },
    {
      id: 'leaveReason',
      type: 'textarea',
      label: '离职原因',
      placeholder: '请说明原因...',
    },
    // 通用字段
    {
      id: 'contacts',
      type: 'array',
      label: '联系人',
      children: [
        { id: 'contactName', type: 'input', label: '姓名', placeholder: '请输入联系人姓名' },
        { id: 'contactPhone', type: 'input', label: '电话', placeholder: '请输入联系人电话' },
        { id: 'contactRole', type: 'select', label: '角色', options: [
          { label: '负责人', value: 'leader' },
          { label: '对接人', value: 'contact' },
          { label: '技术人员', value: 'tech' },
        ]},
      ],
    },
    {
      id: 'submitComment',
      type: 'textarea',
      label: '补充说明',
      placeholder: '有其他想说的可以写在这里...',
    },
  ],
  rules: [
    // ===== 问卷类型联动 =====
    // 客户满意度类型
    {
      id: 'rule-satisfaction-type',
      trigger: ['surveyType'],
      condition: { type: 'compare', field: 'surveyType', operator: 'equals', value: 'satisfaction' },
      actions: [
        { type: 'setVisible', target: 'serviceRating', payload: true },
        { type: 'setVisible', target: 'dissatisfactionReason', payload: true },
        { type: 'setVisible', target: 'productName', payload: false },
        { type: 'setVisible', target: 'featureRequest', payload: false },
        { type: 'setVisible', target: 'bugReport', payload: false },
        { type: 'setVisible', target: 'bugDescription', payload: false },
        { type: 'setVisible', target: 'department', payload: false },
        { type: 'setVisible', target: 'workYears', payload: false },
        { type: 'setVisible', target: 'satisfaction', payload: false },
        { type: 'setVisible', target: 'leaveIntention', payload: false },
        { type: 'setVisible', target: 'leaveReason', payload: false },
      ],
    },
    // 产品反馈类型
    {
      id: 'rule-product-type',
      trigger: ['surveyType'],
      condition: { type: 'compare', field: 'surveyType', operator: 'equals', value: 'product' },
      actions: [
        { type: 'setVisible', target: 'serviceRating', payload: false },
        { type: 'setVisible', target: 'dissatisfactionReason', payload: false },
        { type: 'setVisible', target: 'otherReason', payload: false },
        { type: 'setVisible', target: 'productName', payload: true },
        { type: 'setVisible', target: 'featureRequest', payload: true },
        { type: 'setVisible', target: 'bugReport', payload: true },
        { type: 'setVisible', target: 'department', payload: false },
        { type: 'setVisible', target: 'workYears', payload: false },
        { type: 'setVisible', target: 'satisfaction', payload: false },
        { type: 'setVisible', target: 'leaveIntention', payload: false },
        { type: 'setVisible', target: 'leaveReason', payload: false },
      ],
    },
    // 员工调研类型
    {
      id: 'rule-employee-type',
      trigger: ['surveyType'],
      condition: { type: 'compare', field: 'surveyType', operator: 'equals', value: 'employee' },
      actions: [
        { type: 'setVisible', target: 'serviceRating', payload: false },
        { type: 'setVisible', target: 'dissatisfactionReason', payload: false },
        { type: 'setVisible', target: 'otherReason', payload: false },
        { type: 'setVisible', target: 'productName', payload: false },
        { type: 'setVisible', target: 'featureRequest', payload: false },
        { type: 'setVisible', target: 'bugReport', payload: false },
        { type: 'setVisible', target: 'bugDescription', payload: false },
        { type: 'setVisible', target: 'department', payload: true },
        { type: 'setVisible', target: 'workYears', payload: true },
        { type: 'setVisible', target: 'satisfaction', payload: true },
        { type: 'setVisible', target: 'leaveIntention', payload: true },
      ],
    },
    // ===== 答案联动 =====
    // 评分 <= 2 时显示不满意原因
    {
      id: 'rule-low-rating',
      trigger: ['serviceRating'],
      condition: { type: 'compare', field: 'serviceRating', operator: 'lte', value: 2 },
      actions: [
        { type: 'setVisible', target: 'dissatisfactionReason', payload: true },
        { type: 'setRequired', target: 'dissatisfactionReason', payload: true },
      ],
      elseActions: [
        { type: 'setVisible', target: 'dissatisfactionReason', payload: false },
        { type: 'setRequired', target: 'dissatisfactionReason', payload: false },
      ],
    },
    // 选择"其他"原因时显示文本框
    {
      id: 'rule-other-reason',
      trigger: ['dissatisfactionReason'],
      condition: { type: 'compare', field: 'dissatisfactionReason', operator: 'includes', value: 'other' },
      actions: [
        { type: 'setVisible', target: 'otherReason', payload: true },
        { type: 'setRequired', target: 'otherReason', payload: true },
      ],
      elseActions: [
        { type: 'setVisible', target: 'otherReason', payload: false },
        { type: 'setRequired', target: 'otherReason', payload: false },
      ],
    },
    // Bug开关联动
    {
      id: 'rule-bug-toggle',
      trigger: ['bugReport'],
      condition: { type: 'compare', field: 'bugReport', operator: 'equals', value: true },
      actions: [
        { type: 'setVisible', target: 'bugDescription', payload: true },
        { type: 'setRequired', target: 'bugDescription', payload: true },
      ],
      elseActions: [
        { type: 'setVisible', target: 'bugDescription', payload: false },
        { type: 'setRequired', target: 'bugDescription', payload: false },
      ],
    },
    // 离职意向联动
    {
      id: 'rule-leave-reason',
      trigger: ['leaveIntention'],
      condition: {
        type: 'compare',
        field: 'leaveIntention',
        operator: 'in',
        value: ['considering', 'decided'],
      },
      actions: [
        { type: 'setVisible', target: 'leaveReason', payload: true },
        { type: 'setRequired', target: 'leaveReason', payload: true },
      ],
      elseActions: [
        { type: 'setVisible', target: 'leaveReason', payload: false },
        { type: 'setRequired', target: 'leaveReason', payload: false },
      ],
    },
    // 复杂条件：员工调研 + 工作年限>5 + 不满意 => 标记高风险
    {
      id: 'rule-high-risk-employee',
      trigger: ['surveyType', 'workYears', 'satisfaction'],
      condition: {
        type: 'and',
        children: [
          { type: 'compare', field: 'surveyType', operator: 'equals', value: 'employee' },
          { type: 'compare', field: 'workYears', operator: 'gt', value: 5 },
          { type: 'compare', field: 'satisfaction', operator: 'equals', value: 'dissatisfied' },
        ],
      },
      actions: [
        { type: 'setRequired', target: 'leaveIntention', payload: true },
        { type: 'setProps', target: 'submitComment', payload: { placeholder: '高风险员工，请管理者详细了解情况后填写' } },
      ],
      elseActions: [
        { type: 'setRequired', target: 'leaveIntention', payload: false },
        { type: 'setProps', target: 'submitComment', payload: { placeholder: '有其他想说的可以写在这里...' } },
      ],
    },
  ],
};

const QuestionnaireDemo: React.FC = () => {
  return (
    <div style={{ maxWidth: 700, margin: '0 auto', padding: 24 }}>
      <Typography>
        <Title level={3}>动态问卷演示</Title>
        <Paragraph>
          演示动态问卷场景下的复杂联动：
        </Paragraph>
        <ul>
          <li>问卷类型切换 → 动态显示不同字段组</li>
          <li>答案联动 → 根据评分显示不满意原因</li>
          <li>多层级联动 → 不满意原因含"其他"时显示文本框</li>
          <li>开关联动 → Bug反馈开关控制描述框</li>
          <li>复杂条件 → 员工 + 工作年限&gt;5 + 不满意 = 高风险</li>
          <li>动态数组 → 可增删的联系人列表</li>
        </ul>
      </Typography>
      <Divider />
      <FormRenderer config={questionnaireConfig} />
      <FormDebugger />
    </div>
  );
};

export default QuestionnaireDemo;
