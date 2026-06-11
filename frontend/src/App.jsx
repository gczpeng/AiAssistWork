import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom'
import { Layout, Menu } from 'antd'
import {
  HomeOutlined,
  FileTextOutlined,
  UserOutlined,
  FileZipOutlined,
  HistoryOutlined,
} from '@ant-design/icons'
import { useState } from 'react'
import DashboardPage from './pages/DashboardPage'
import ExpensePage from './pages/ExpensePage'
import ProfilePage from './pages/ProfilePage'
import TemplateManagePage from './pages/TemplateManagePage'
import HistoryPage from './pages/HistoryPage'

const { Sider, Content, Header } = Layout

const menuItems = [
  { key: '/', icon: <HomeOutlined />, label: '首页' },
  { key: '/expense', icon: <FileTextOutlined />, label: '智能报销' },
  { key: '/profile', icon: <UserOutlined />, label: '个人信息' },
  { key: '/templates', icon: <FileZipOutlined />, label: '模板管理' },
  { key: '/history', icon: <HistoryOutlined />, label: '历史记录' },
]

function AppLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        theme="light"
        style={{ borderRight: '1px solid #f0f0f0' }}
      >
        <div
          style={{
            height: 48,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 'bold',
            fontSize: collapsed ? 14 : 16,
            color: '#1677ff',
            padding: '0 12px',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
          }}
        >
          {collapsed ? '报销' : '智能报销助手'}
        </div>
        <Menu
          mode="inline"
          items={menuItems}
          selectedKeys={[location.pathname]}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <Layout>
        <Header
          style={{
            background: '#fff',
            padding: '0 24px',
            borderBottom: '1px solid #f0f0f0',
            display: 'flex',
            alignItems: 'center',
            fontSize: 16,
            fontWeight: 500,
          }}
        >
          智能报销材料填报助手
        </Header>
        <Content style={{ margin: 24, padding: 24, background: '#fff', borderRadius: 8, minHeight: 280 }}>
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/expense" element={<ExpensePage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/templates" element={<TemplateManagePage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Content>
      </Layout>
    </Layout>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AppLayout />
    </BrowserRouter>
  )
}

export default App
