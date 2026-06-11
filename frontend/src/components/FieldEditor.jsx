import { Card, Input, DatePicker, InputNumber, Tag, Space, Typography, Row, Col, Radio } from 'antd'
import dayjs from 'dayjs'
import { CheckCircleOutlined, EditOutlined, ExclamationCircleOutlined, RobotOutlined, UserOutlined } from '@ant-design/icons'

const { Text } = Typography
const { TextArea } = Input

const STATUS_CONFIG = {
  profile_filled: { label: '来自档案', color: 'default', icon: <UserOutlined /> },
  auto_filled: { label: 'AI 识别', color: 'blue', icon: <RobotOutlined /> },
  missing: { label: '需补齐', color: 'red', icon: <ExclamationCircleOutlined /> },
  modified: { label: '已修改', color: 'orange', icon: <EditOutlined /> },
  confirmed: { label: '已确认', color: 'green', icon: <CheckCircleOutlined /> },
}

export default function FieldEditor({ fields = [], onChange }) {
  function handleFieldChange(fieldKey, value) {
    const updated = fields.map((f) => {
      if (f.field_key === fieldKey) {
        const status = f.status === 'missing' ? 'modified' : (f.status === 'profile_filled' || f.status === 'auto_filled') ? 'modified' : f.status
        return { ...f, value: String(value ?? ''), status }
      }
      return f
    })
    onChange(updated)
  }

  function renderInput(field) {
    const value = field.value || ''
    switch (field.field_type) {
      case 'select':
        return (
          <Radio.Group
            value={value}
            onChange={(e) => handleFieldChange(field.field_key, e.target.value)}
          >
            <Space wrap>
              {(field.options || []).map((opt) => (
                <Radio key={opt} value={opt}>{opt}</Radio>
              ))}
            </Space>
          </Radio.Group>
        )
      case 'date':
        return (
          <DatePicker
            value={value ? dayjs(value) : undefined}
            onChange={(_, dateString) => handleFieldChange(field.field_key, dateString)}
            placeholder="请选择日期"
            style={{ width: '100%' }}
          />
        )
      case 'number':
        return (
          <InputNumber
            value={value || undefined}
            onChange={(v) => handleFieldChange(field.field_key, v)}
            placeholder="请输入数字"
            style={{ width: '100%' }}
          />
        )
      case 'textarea':
        return (
          <TextArea
            value={value}
            onChange={(e) => handleFieldChange(field.field_key, e.target.value)}
            placeholder="请输入内容"
            rows={2}
          />
        )
      default:
        return (
          <Input
            value={value}
            onChange={(e) => handleFieldChange(field.field_key, e.target.value)}
            placeholder="请输入"
          />
        )
    }
  }

  // 按状态分组显示
  const grouped = {
    profile_filled: fields.filter((f) => f.status === 'profile_filled'),
    auto_filled: fields.filter((f) => f.status === 'auto_filled'),
    modified: fields.filter((f) => f.status === 'modified'),
    missing: fields.filter((f) => f.status === 'missing'),
  }

  function fieldColSpan(field) {
    return field.field_type === 'select' ? 24 : 12
  }

  return (
    <div>
      {/* 缺失字段（优先展示） */}
      {grouped.missing.length > 0 && (
        <Card
          title={<span style={{ color: '#ff4d4f' }}><ExclamationCircleOutlined /> 需要补齐的字段</span>}
          size="small"
          style={{ marginBottom: 16, borderColor: '#ffccc7' }}
        >
          <Row gutter={[16, 12]}>
            {grouped.missing.map((field) => (
              <Col span={fieldColSpan(field)} key={field.field_key}>
                <div>
                  <Space size={4} style={{ marginBottom: 4 }}>
                    <Text strong>{field.field_label}</Text>
                    {field.required && <Tag color="red">必填</Tag>}
                  </Space>
                  {renderInput(field)}
                </div>
              </Col>
            ))}
          </Row>
        </Card>
      )}

      {/* 已修改的字段 */}
      {grouped.modified.length > 0 && (
        <Card
          title={<span style={{ color: '#fa8c16' }}><EditOutlined /> 已修改的字段</span>}
          size="small"
          style={{ marginBottom: 16 }}
        >
          <Row gutter={[16, 12]}>
            {grouped.modified.map((field) => (
              <Col span={fieldColSpan(field)} key={field.field_key}>
                <div>
                  <Space size={4} style={{ marginBottom: 4 }}>
                    <Text strong>{field.field_label}</Text>
                    {field.required && <Tag color="red">必填</Tag>}
                  </Space>
                  {renderInput(field)}
                </div>
              </Col>
            ))}
          </Row>
        </Card>
      )}

      {/* AI 识别字段 */}
      {grouped.auto_filled.length > 0 && (
        <Card
          title={<span style={{ color: '#1677ff' }}><RobotOutlined /> AI 识别字段</span>}
          size="small"
          style={{ marginBottom: 16 }}
        >
          <Row gutter={[16, 12]}>
            {grouped.auto_filled.map((field) => (
              <Col span={fieldColSpan(field)} key={field.field_key}>
                <div>
                  <Space size={4} style={{ marginBottom: 4 }}>
                    <Text strong>{field.field_label}</Text>
                    {field.required && <Tag color="red">必填</Tag>}
                  </Space>
                  {renderInput(field)}
                </div>
              </Col>
            ))}
          </Row>
        </Card>
      )}

      {/* 个人档案字段 */}
      {grouped.profile_filled.length > 0 && (
        <Card
          title={<span style={{ color: '#666' }}><UserOutlined /> 来自个人档案</span>}
          size="small"
          style={{ marginBottom: 16, background: '#fafafa' }}
        >
          <Row gutter={[16, 12]}>
            {grouped.profile_filled.map((field) => (
              <Col span={fieldColSpan(field)} key={field.field_key}>
                <div>
                  <Space size={4} style={{ marginBottom: 4 }}>
                    <Text strong>{field.field_label}</Text>
                    {field.required && <Tag>必填</Tag>}
                  </Space>
                  {renderInput(field)}
                </div>
              </Col>
            ))}
          </Row>
        </Card>
      )}
    </div>
  )
}
