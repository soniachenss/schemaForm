import React, { useState } from 'react';
import { Card, Tag, Timeline, Switch, Button, Collapse, Typography } from 'antd';
import { BugOutlined, ClearOutlined } from '@ant-design/icons';
import { useSelector, useDispatch } from 'react-redux';
import { traceActions } from '../store';
import type { RootState } from '../store';
import { TraceRecord } from '../engine/types';

const { Text, Title } = Typography;
const { Panel } = Collapse;

/**
 * 表单调试面板
 * 显示依赖图追踪、字段状态、规则执行日志
 */
export const FormDebugger: React.FC = () => {
  const dispatch = useDispatch();
  const records = useSelector((state: RootState) => state.trace.records);
  const enabled = useSelector((state: RootState) => state.trace.enabled);
  const formValues = useSelector((state: RootState) => state.form.values);
  const fieldMeta = useSelector((state: RootState) => state.form.fieldMeta);
  const [collapsed, setCollapsed] = useState(false);

  if (collapsed) {
    return (
      <div
        style={{
          position: 'fixed',
          bottom: 16,
          right: 16,
          zIndex: 1000,
        }}
      >
        <Button
          type="primary"
          icon={<BugOutlined />}
          onClick={() => setCollapsed(false)}
          shape="circle"
          size="large"
        />
      </div>
    );
  }

  return (
    <Card
      title={
        <span>
          <BugOutlined style={{ marginRight: 8 }} />
          联动调试面板
        </span>
      }
      extra={
        <span>
          <Switch
            checkedChildren="追踪开"
            unCheckedChildren="追踪关"
            checked={enabled}
            onChange={(checked) => dispatch(traceActions.setEnabled(checked))}
            style={{ marginRight: 8 }}
          />
          <Button
            size="small"
            icon={<ClearOutlined />}
            onClick={() => dispatch(traceActions.clearRecords())}
            style={{ marginRight: 8 }}
          >
            清空
          </Button>
          <Button size="small" onClick={() => setCollapsed(true)}>
            收起
          </Button>
        </span>
      }
      style={{
        position: 'fixed',
        bottom: 16,
        right: 16,
        width: 500,
        maxHeight: '60vh',
        overflow: 'auto',
        zIndex: 1000,
        boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
      }}
      size="small"
    >
      <Collapse defaultActiveKey={['trace']} size="small">
        <Panel header={`执行链路 (${records.length})`} key="trace">
          <Timeline style={{ maxHeight: 300, overflow: 'auto' }}>
            {records.slice(-20).reverse().map((record) => (
              <Timeline.Item
                key={record.id}
                color={record.conditionResult ? 'green' : 'red'}
              >
                <TraceItem record={record} />
              </Timeline.Item>
            ))}
          </Timeline>
          {records.length === 0 && (
            <Text type="secondary">暂无追踪记录，操作表单后将显示联动链路</Text>
          )}
        </Panel>

        <Panel header="字段值" key="values">
          <pre style={{ fontSize: 12, maxHeight: 200, overflow: 'auto' }}>
            {JSON.stringify(formValues, null, 2)}
          </pre>
        </Panel>

        <Panel header="字段 Meta" key="meta">
          <div style={{ maxHeight: 200, overflow: 'auto' }}>
            {Object.entries(fieldMeta).map(([id, meta]) => (
              <div key={id} style={{ marginBottom: 4 }}>
                <Text code>{id}</Text>
                {!meta.visible && <Tag color="red">隐藏</Tag>}
                {meta.disabled && <Tag color="orange">禁用</Tag>}
                {meta.required && <Tag color="blue">必填</Tag>}
              </div>
            ))}
          </div>
        </Panel>
      </Collapse>
    </Card>
  );
};

/**
 * 单条追踪记录
 */
const TraceItem: React.FC<{ record: TraceRecord }> = ({ record }) => (
  <div style={{ fontSize: 12 }}>
    <div>
      <Tag color="blue">{record.triggerField}</Tag>
      <span style={{ margin: '0 4px' }}>→</span>
      <Tag color={record.conditionResult ? 'green' : 'red'}>
        {record.rule.id}
      </Tag>
      <span style={{ margin: '0 4px' }}>→</span>
      {record.affectedFields.map((f) => (
        <Tag key={f} color="purple">{f}</Tag>
      ))}
    </div>
    <Text type="secondary" style={{ fontSize: 11 }}>
      {record.conditionResult ? '✓ 条件满足' : '✗ 条件不满足'}
      {' | '}
      {record.executedActions.map((a) => `${a.type}(${a.target})`).join(', ')}
      {' | '}
      {record.duration.toFixed(2)}ms
    </Text>
  </div>
);
