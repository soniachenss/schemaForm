import React from 'react';
import { Typography, Divider } from 'antd';
import { FormRenderer } from '../components/FormRenderer';
import { FormDebugger } from '../components/FormDebugger';
import { FormConfig } from '../engine/types';

const { Title, Paragraph } = Typography;

/**
 * 基础联动演示
 * 场景：用户类型选择 -> 联动显隐企业名称/个人年龄字段
 */
const basicConfig: FormConfig = {
  id: 'basic-demo',
  title: '基础联动演示',
  layout: { type: 'horizontal', labelCol: 6, wrapperCol: 18 },
  fields: [
    {
      id: 'userType',
      type: 'select',
      label: '用户类型',
      placeholder: '请选择用户类型',
      options: [
        { label: '个人', value: 'personal' },
        { label: '企业', value: 'enterprise' },
      ],
    },
    {
      id: 'name',
      type: 'input',
      label: '姓名',
      placeholder: '请输入姓名',
    },
    {
      id: 'age',
      type: 'number',
      label: '年龄',
      placeholder: '请输入年龄',
    },
    {
      id: 'companyName',
      type: 'input',
      label: '企业名称',
      placeholder: '请输入企业名称',
    },
    {
      id: 'companySize',
      type: 'select',
      label: '企业规模',
      options: [
        { label: '1-50人', value: 'small' },
        { label: '50-200人', value: 'medium' },
        { label: '200-1000人', value: 'large' },
        { label: '1000人以上', value: 'xlarge' },
      ],
    },
    {
      id: 'industry',
      type: 'select',
      label: '所属行业',
      options: [
        { label: '互联网', value: 'internet' },
        { label: '金融', value: 'finance' },
        { label: '教育', value: 'education' },
        { label: '医疗', value: 'medical' },
        { label: '制造业', value: 'manufacturing' },
      ],
    },
    {
      id: 'advancedOptions',
      type: 'switch',
      label: '显示高级选项',
    },
    {
      id: 'remark',
      type: 'textarea',
      label: '备注',
      placeholder: '请输入备注信息',
    },
  ],
  rules: [
    // 规则1：选择"个人"时，显示年龄，隐藏企业相关字段
    {
      id: 'rule-personal',
      trigger: ['userType'],
      condition: {
        type: 'compare',
        field: 'userType',
        operator: 'equals',
        value: 'personal',
      },
      actions: [
        { type: 'setVisible', target: 'age', payload: true },
        { type: 'setVisible', target: 'companyName', payload: false },
        { type: 'setVisible', target: 'companySize', payload: false },
        { type: 'setVisible', target: 'industry', payload: false },
      ],
      elseActions: [
        { type: 'setVisible', target: 'age', payload: false },
        { type: 'setVisible', target: 'companyName', payload: true },
        { type: 'setVisible', target: 'companySize', payload: true },
        { type: 'setVisible', target: 'industry', payload: true },
      ],
    },
    // 规则2：企业用户且规模大于200人且行业为互联网/金融时，必填备注
    {
      id: 'rule-enterprise-advanced',
      trigger: ['userType', 'companySize', 'industry'],
      condition: {
        type: 'and',
        children: [
          { type: 'compare', field: 'userType', operator: 'equals', value: 'enterprise' },
          { type: 'compare', field: 'companySize', operator: 'in', value: ['large', 'xlarge'] },
          { type: 'compare', field: 'industry', operator: 'in', value: ['internet', 'finance'] },
        ],
      },
      actions: [
        { type: 'setRequired', target: 'remark', payload: true },
        { type: 'setProps', target: 'remark', payload: { placeholder: '大型互联网/金融企业请详细描述业务需求' } },
      ],
      elseActions: [
        { type: 'setRequired', target: 'remark', payload: false },
        { type: 'setProps', target: 'remark', payload: { placeholder: '请输入备注信息' } },
      ],
    },
    // 规则3：未选择用户类型时，所有后续字段禁用
    {
      id: 'rule-disable-without-type',
      trigger: ['userType'],
      condition: {
        type: 'compare',
        field: 'userType',
        operator: 'isNull',
        value: null,
      },
      actions: [
        { type: 'setDisabled', target: 'name', payload: true },
        { type: 'setDisabled', target: 'age', payload: true },
        { type: 'setDisabled', target: 'companyName', payload: true },
        { type: 'setDisabled', target: 'remark', payload: true },
      ],
      elseActions: [
        { type: 'setDisabled', target: 'name', payload: false },
        { type: 'setDisabled', target: 'age', payload: false },
        { type: 'setDisabled', target: 'companyName', payload: false },
        { type: 'setDisabled', target: 'remark', payload: false },
      ],
    },
  ],
};

const BasicDemo: React.FC = () => {
  return (
    <div style={{ maxWidth: 700, margin: '0 auto', padding: 24 }}>
      <Typography>
        <Title level={3}>基础联动演示</Title>
        <Paragraph>
          演示 TCA（Trigger-Condition-Action）模型的基础用法：
        </Paragraph>
        <ul>
          <li>选择"用户类型"触发字段显隐联动</li>
          <li>多条件组合（企业 + 规模 + 行业）触发必填/提示语联动</li>
          <li>空值判断触发禁用联动</li>
        </ul>
      </Typography>
      <Divider />
      <FormRenderer config={basicConfig} />
      <FormDebugger />
    </div>
  );
};

export default BasicDemo;
