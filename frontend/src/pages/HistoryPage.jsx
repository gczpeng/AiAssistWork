import { useEffect, useState } from 'react'
import { Table, Tag, Button, Space, Typography, Card, Select, message } from 'antd'
import { ReloadOutlined } from '@ant-design/icons'
import client from '../api/client'

const { Title } = Typography

const SCENARIO_LABEL = { travel: '差旅报销', reception: '接待报销', office_purchase: '办公采购' }
const STATUS_LABEL = { draft: '草稿', previewed: '已预览', confirmed: '已确认', generated: '已生成' }
const STATUS_COLOR = { draft: 'default', previewed: 'processing', confirmed: 'warning', generated: 'success' }

export default function HistoryPage() {
  const [data, setData] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState(null)

  useEffect(() => {
    loadHistory()
  }, [page, statusFilter])

  async function loadHistory() {
    setLoading(true)
    try {
      const params = { page, page_size: 20 }
      if (statusFilter) params.status = statusFilter
      const result = await client.get('/history', { params })
      setData(result?.items || [])
      setTotal(result?.total || 0)
    } catch {
      // handled
    } finally {
      setLoading(false)
    }
  }

  const columns = [
    {
      title: '任务ID',
      dataIndex: 'task_id',
      key: 'task_id',
      width: 80,
    },
    {
      title: '报销类型',
      dataIndex: 'scenario_type',
      key: 'scenario_type',
      render: (v) => <Tag color="blue">{SCENARIO_LABEL[v] || v}</Tag>,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (v) => <Tag color={STATUS_COLOR[v]}>{STATUS_LABEL[v] || v}</Tag>,
    },
    {
      title: '文件数',
      dataIndex: 'file_count',
      key: 'file_count',
      width: 80,
      render: (v) => v || 0,
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (v) => v ? new Date(v).toLocaleString('zh-CN') : '-',
    },
    {
      title: '更新时间',
      dataIndex: 'updated_at',
      key: 'updated_at',
      render: (v) => v ? new Date(v).toLocaleString('zh-CN') : '-',
    },
  ]

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <Title level={4} style={{ margin: 0 }}>历史记录</Title>
        <Space>
          <Select
            value={statusFilter}
            onChange={(v) => { setStatusFilter(v); setPage(1) }}
            placeholder="按状态筛选"
            allowClear
            style={{ width: 140 }}
            options={[
              { value: 'draft', label: '草稿' },
              { value: 'previewed', label: '已预览' },
              { value: 'confirmed', label: '已确认' },
              { value: 'generated', label: '已生成' },
            ]}
          />
          <Button icon={<ReloadOutlined />} onClick={loadHistory}>刷新</Button>
        </Space>
      </div>

      <Card>
        <Table
          columns={columns}
          dataSource={data}
          rowKey="task_id"
          loading={loading}
          pagination={{
            current: page,
            total,
            pageSize: 20,
            onChange: setPage,
            showTotal: (t) => `共 ${t} 条`,
          }}
        />
      </Card>
    </div>
  )
}
