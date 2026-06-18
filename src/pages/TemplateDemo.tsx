import React, { useState } from 'react';
import { Typography, Divider, Select, Card, Space, Button } from 'antd';
import { FormRenderer } from '../components/FormRenderer';
import { FormDebugger } from '../components/FormDebugger';
import { FormConfig } from '../engine/types';

const { Title, Paragraph, Text } = Typography;

// ====== 模板定义 ======

const registrationTemplate: FormConfig = {
  id: 'registration-template',
  title: '用户注册表单',
  layout: { type: 'horizontal', labelCol: 6, wrapperCol: 18 },
  fields: [
    { id: 'username', type: 'input', label: '用户名', placeholder: '请输入用户名' },
    { id: 'email', type: 'input', label: '邮箱', placeholder: 'example@mail.com' },
    { id: 'password', type: 'input', label: '密码', placeholder: '请输入密码', props: { type: 'password' } },
    { id: 'role', type: 'select', label: '角色', options: [
      { label: '普通用户', value: 'user' },
      { label: '管理员', value: 'admin' },
      { label: '超级管理员', value: 'superadmin' },
    ]},
    { id: 'adminCode', type: 'input', label: '管理员授权码', placeholder: '请输入授权码' },
    { id: 'permissions', type: 'checkbox', label: '权限', options: [
      { label: '读取', value: 'read' },
      { label: '写入', value: 'write' },
      { label: '删除', value: 'delete' },
      { label: '管理', value: 'manage' },
    ]},
  ],
  rules: [
    {
      id: 'rule-admin-code',
      trigger: ['role'],
      condition: { type: 'compare', field: 'role', operator: 'in', value: ['admin', 'superadmin'] },
      actions: [
        { type: 'setVisible', target: 'adminCode', payload: true },
        { type: 'setRequired', target: 'adminCode', payload: true },
        { type: 'setVisible', target: 'permissions', payload: true },
      ],
      elseActions: [
        { type: 'setVisible', target: 'adminCode', payload: false },
        { type: 'setRequired', target: 'adminCode', payload: false },
        { type: 'setVisible', target: 'permissions', payload: false },
      ],
    },
  ],
};

const feedbackTemplate: FormConfig = {
  id: 'feedback-template',
  title: '反馈收集表单',
  layout: { type: 'horizontal', labelCol: 6, wrapperCol: 18 },
  fields: [
    { id: 'feedbackType', type: 'radio', label: '反馈类型', options: [
      { label: '功能建议', value: 'feature' },
      { label: '缺陷报告', value: 'bug' },
      { label: '体验优化', value: 'ux' },
    ]},
    { id: 'severity', type: 'select', label: '严重程度', options: [
      { label: '致命', value: 'critical' },
      { label: '严重', value: 'major' },
      { label: '一般', value: 'minor' },
      { label: '建议', value: 'suggestion' },
    ]},
    { id: 'module', type: 'select', label: '相关模块', options: [
      { label: '登录模块', value: 'login' },
      { label: '首页', value: 'home' },
      { label: '订单', value: 'order' },
      { label: '支付', value: 'payment' },
      { label: '其他', value: 'other' },
    ]},
    { id: 'description', type: 'textarea', label: '详细描述', placeholder: '请详细描述...' },
    { id: 'reproSteps', type: 'textarea', label: '复现步骤', placeholder: '1. 打开...\n2. 点击...\n3. 观察到...' },
    { id: 'expectedResult', type: 'textarea', label: '期望结果', placeholder: '期望系统应该...' },
    { id: 'contactEmail', type: 'input', label: '联系邮箱', placeholder: '方便我们跟进' },
  ],
  rules: [
    {
      id: 'rule-bug-fields',
      trigger: ['feedbackType'],
      condition: { type: 'compare', field: 'feedbackType', operator: 'equals', value: 'bug' },
      actions: [
        { type: 'setVisible', target: 'severity', payload: true },
        { type: 'setVisible', target: 'reproSteps', payload: true },
        { type: 'setVisible', target: 'expectedResult', payload: true },
        { type: 'setRequired', target: 'severity', payload: true },
        { type: 'setRequired', target: 'reproSteps', payload: true },
      ],
      elseActions: [
        { type: 'setVisible', target: 'severity', payload: false },
        { type: 'setVisible', target: 'reproSteps', payload: false },
        { type: 'setVisible', target: 'expectedResult', payload: false },
        { type: 'setRequired', target: 'severity', payload: false },
        { type: 'setRequired', target: 'reproSteps', payload: false },
      ],
    },
    {
      id: 'rule-critical-contact',
      trigger: ['severity'],
      condition: { type: 'compare', field: 'severity', operator: 'in', value: ['critical', 'major'] },
      actions: [
        { type: 'setRequired', target: 'contactEmail', payload: true },
        { type: 'setProps', target: 'contactEmail', payload: { placeholder: '严重问题需要联系方式以便跟进' } },
      ],
      elseActions: [
        { type: 'setRequired', target: 'contactEmail', payload: false },
        { type: 'setProps', target: 'contactEmail', payload: { placeholder: '方便我们跟进' } },
      ],
    },
  ],
};

const orderTemplate: FormConfig = {
  id: 'order-template',
  title: '订单配置表单',
  layout: { type: 'horizontal', labelCol: 6, wrapperCol: 18 },
  fields: [
    { id: 'orderType', type: 'radio', label: '订单类型', options: [
      { label: '标准订单', value: 'standard' },
      { label: '定制订单', value: 'custom' },
      { label: '批量订单', value: 'bulk' },
    ]},
    { id: 'quantity', type: 'number', label: '数量', placeholder: '请输入数量' },
    { id: 'unitPrice', type: 'number', label: '单价', placeholder: '请输入单价' },
    { id: 'discount', type: 'select', label: '折扣', options: [
      { label: '无折扣', value: 0 },
      { label: '9折', value: 10 },
      { label: '8折', value: 20 },
      { label: '7折', value: 30 },
    ]},
    { id: 'customSpec', type: 'textarea', label: '定制规格', placeholder: '请详细描述定制需求...' },
    { id: 'bulkContract', type: 'switch', label: '是否签订合同' },
    { id: 'contractNo', type: 'input', label: '合同编号', placeholder: '请输入合同编号' },
    { id: 'deliveryDate', type: 'date', label: '交货日期' },
    { id: 'notes', type: 'textarea', label: '备注' },
  ],
  rules: [
    {
      id: 'rule-custom-spec',
      trigger: ['orderType'],
      condition: { type: 'compare', field: 'orderType', operator: 'equals', value: 'custom' },
      actions: [
        { type: 'setVisible', target: 'customSpec', payload: true },
        { type: 'setRequired', target: 'customSpec', payload: true },
        { type: 'setVisible', target: 'bulkContract', payload: false },
        { type: 'setVisible', target: 'contractNo', payload: false },
      ],
      elseActions: [
        { type: 'setVisible', target: 'customSpec', payload: false },
        { type: 'setRequired', target: 'customSpec', payload: false },
      ],
    },
    {
      id: 'rule-bulk-contract',
      trigger: ['orderType'],
      condition: { type: 'compare', field: 'orderType', operator: 'equals', value: 'bulk' },
      actions: [
        { type: 'setVisible', target: 'bulkContract', payload: true },
        { type: 'setVisible', target: 'discount', payload: true },
        { type: 'setVisible', target: 'customSpec', payload: false },
      ],
      elseActions: [
        { type: 'setVisible', target: 'bulkContract', payload: false },
        { type: 'setVisible', target: 'contractNo', payload: false },
      ],
    },
    {
      id: 'rule-contract-no',
      trigger: ['bulkContract'],
      condition: { type: 'compare', field: 'bulkContract', operator: 'equals', value: true },
      actions: [
        { type: 'setVisible', target: 'contractNo', payload: true },
        { type: 'setRequired', target: 'contractNo', payload: true },
      ],
      elseActions: [
        { type: 'setVisible', target: 'contractNo', payload: false },
        { type: 'setRequired', target: 'contractNo', payload: false },
      ],
    },
  ],
};

const templates: Record<string, FormConfig> = {
  registration: registrationTemplate,
  feedback: feedbackTemplate,
  order: orderTemplate,
};

const TemplateDemo: React.FC = () => {
  const [selectedTemplate, setSelectedTemplate] = useState<string>('registration');
  const currentConfig = templates[selectedTemplate];

  return (
    <div style={{ maxWidth: 700, margin: '0 auto', padding: 24 }}>
      <Typography>
        <Title level={3}>模板化配置演示</Title>
        <Paragraph>
          演示从预定义模板加载表单配置，运行时动态切换 JSON 配置：
        </Paragraph>
        <ul>
          <li>切换模板 → 整个表单结构和规则动态替换</li>
          <li>每个模板有独立的字段和联动规则</li>
          <li>同一个引擎实例支持任意 JSON 配置驱动</li>
        </ul>
      </Typography>
      <Divider />

      <Card style={{ marginBottom: 16 }}>
        <Space>
          <Text strong>选择模板：</Text>
          <Select
            value={selectedTemplate}
            onChange={setSelectedTemplate}
            style={{ width: 200 }}
            options={[
              { label: '用户注册', value: 'registration' },
              { label: '反馈收集', value: 'feedback' },
              { label: '订单配置', value: 'order' },
            ]}
          />
        </Space>
      </Card>

      <Card title={currentConfig.title}>
        <FormRenderer key={selectedTemplate} config={currentConfig} />
      </Card>

      <FormDebugger />
    </div>
  );
};

export default TemplateDemo;
