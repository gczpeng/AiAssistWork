import { useEffect, useState } from 'react'
import { Card, Typography, Row, Col, List, Tag, Empty, Spin } from 'antd'
import {
  FileTextOutlined,
  UserOutlined,
  FileZipOutlined,
  HistoryOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import client from '../api/client'

const { Title, Paragraph, Text } = Typography

const shortcuts = [
  { title: '智能报销', desc: '上传材料，自动生成报销文档', icon: <FileTextOutlined style={{ fontSize: 32, color: '#1677ff' }} />, path: '/expense' },
  { title: '个人信息', desc: '维护个人档案与银行信息', icon: <UserOutlined style={{ fontSize: 32, color: '#52c41a' }} />, path: '/profile' },
  { title: '模板管理', desc: '上传和管理 Word 报销模板', icon: <FileZipOutlined style={{ fontSize: 32, color: '#faad14' }} />, path: '/templates' },
  { title: '历史记录', desc: '查看历史报销任务和文件', icon: <HistoryOutlined style={{ fontSize: 32, color: '#722ed1' }} />, path: '/history' },
]

const SCENARIO_LABEL = { travel: '差旅报销', reception: '接待报销', office_purchase: '办公采购' }
const STATUS_LABEL = { draft: '草稿', previewed: '已预览', confirmed: '已确认', generated: '已生成' }
const STATUS_COLOR = { draft: 'default', previewed: 'processing', confirmed: 'warning', generated: 'success' }

export default function DashboardPage() {
  const navigate = useNavigate()
  const [recentTasks, setRecentTasks] = useState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    loadRecentTasks()
  }, [])

  async function loadRecentTasks() {
    setLoading(true)
    try {
      const data = await client.get('/history', { params: { page: 1, page_size: 5 } })
      setRecentTasks(data?.items || [])
    } catch {
      // 静默处理
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <Title level={3}>欢迎使用智能报销材料填报助手</Title>
      <Paragraph type="secondary">
        上传报销佐证材料，系统自动识别关键信息，生成可打印的报销申请文档。
      </Paragraph>

      <Row gutter={[16, 16]} style={{ marginTop: 24 }}>
        {shortcuts.map((item) => (
          <Col span={6} key={item.path}>
            <Card hoverable onClick={() => navigate(item.path)} style={{ textAlign: 'center' }}>
              <div style={{ marginBottom: 12 }}>{item.icon}</div>
              <Title level={5}>{item.title}</Title>
              <Paragraph type="secondary" style={{ marginBottom: 0 }}>{item.desc}</Paragraph>
            </Card>
          </Col>
        ))}
      </Row>

      <Card title="最近任务" style={{ marginTop: 24 }} extra={<a onClick={() => navigate('/history')}>查看全部</a>}>
        <Spin spinning={loading}>
          {recentTasks.length === 0 ? (
            <Empty description="暂无任务记录" />
          ) : (
            <List
              dataSource={recentTasks}
              renderItem={(item) => (
                <List.Item>
                  <List.Item.Meta
                    avatar={<FileTextOutlined style={{ fontSize: 20, color: '#1677ff' }} />}
                    title={
                      <a onClick={() => navigate('/history')}>
                        任务 #{item.task_id} — {SCENARIO_LABEL[item.scenario_type] || item.scenario_type}
                      </a>
                    }
                    description={item.created_at ? new Date(item.created_at).toLocaleString('zh-CN') : ''}
                  />
                  <div>
                    <Tag color={STATUS_COLOR[item.status]}>{STATUS_LABEL[item.status] || item.status}</Tag>
                    {item.file_count > 0 && <Text type="secondary">{item.file_count} 个文件</Text>}
                  </div>
                </List.Item>
              )}
            />
          )}
        </Spin>
      </Card>
    </div>
  )
}
