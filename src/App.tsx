import React from 'react';
import { BrowserRouter, Routes, Route, Link, Navigate } from 'react-router-dom';
import { Layout, Menu } from 'antd';
import { FormOutlined, FileTextOutlined, AppstoreOutlined } from '@ant-design/icons';
import BasicDemo from './pages/BasicDemo';
import QuestionnaireDemo from './pages/QuestionnaireDemo';
import TemplateDemo from './pages/TemplateDemo';

const { Header, Content, Sider } = Layout;

const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Layout style={{ minHeight: '100vh' }}>
        <Header style={{ display: 'flex', alignItems: 'center', padding: '0 24px' }}>
          <h1 style={{ color: '#fff', margin: 0, fontSize: 18 }}>
            多表单联动引擎 MVP
          </h1>
        </Header>
        <Layout>
          <Sider width={200} style={{ background: '#fff' }}>
            <Menu
              mode="inline"
              defaultSelectedKeys={['basic']}
              style={{ height: '100%', borderRight: 0 }}
              items={[
                {
                  key: 'basic',
                  icon: <FormOutlined />,
                  label: <Link to="/basic">基础联动</Link>,
                },
                {
                  key: 'questionnaire',
                  icon: <FileTextOutlined />,
                  label: <Link to="/questionnaire">动态问卷</Link>,
                },
                {
                  key: 'template',
                  icon: <AppstoreOutlined />,
                  label: <Link to="/template">模板配置</Link>,
                },
              ]}
            />
          </Sider>
          <Content style={{ padding: 24, background: '#f5f5f5', minHeight: 280 }}>
            <Routes>
              <Route path="/basic" element={<BasicDemo />} />
              <Route path="/questionnaire" element={<QuestionnaireDemo />} />
              <Route path="/template" element={<TemplateDemo />} />
              <Route path="*" element={<Navigate to="/basic" replace />} />
            </Routes>
          </Content>
        </Layout>
      </Layout>
    </BrowserRouter>
  );
};

export default App;
