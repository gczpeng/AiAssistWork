import { Card, Descriptions, Tag, Typography } from 'antd'
import { FileTextOutlined } from '@ant-design/icons'

const { Text, Paragraph } = Typography

const MATERIAL_TYPE_LABEL = {
  invoice: { text: '发票', color: 'red' },
  travel_record: { text: '行程记录', color: 'blue' },
  receipt: { text: '水单', color: 'orange' },
  invitation: { text: '邀请函', color: 'green' },
  other: { text: '其他', color: 'default' },
}

export default function RecognitionResultPanel({ materials = [], formFields = [] }) {
  if (!materials.length && !formFields.length) {
    return null
  }

  return (
    <div>
      {/* 材料摘要 */}
      {materials.length > 0 && (
        <Card title={<><FileTextOutlined /> 材料识别结果</>} size="small" style={{ marginBottom: 16 }}>
          <Descriptions column={1} size="small">
            {materials.map((m) => (
              <Descriptions.Item
                key={m.material_id}
                label={
                  <Tag color={MATERIAL_TYPE_LABEL[m.material_type]?.color || 'default'}>
                    {MATERIAL_TYPE_LABEL[m.material_type]?.text || m.material_type}
                  </Tag>
                }
              >
                {m.summary}
              </Descriptions.Item>
            ))}
          </Descriptions>
        </Card>
      )}

      {/* AI 抽取的字段 */}
      {formFields.length > 0 && (
        <Card title="AI 识别字段" size="small">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {formFields
              .filter((f) => f.source === 'ai' && f.value)
              .map((f) => (
                <Tag key={f.field_key} color="blue">
                  {f.field_label}: {f.value}
                </Tag>
              ))}
            {formFields.filter((f) => f.source === 'ai' && f.value).length === 0 && (
              <Text type="secondary">暂无 AI 识别字段</Text>
            )}
          </div>
        </Card>
      )}
    </div>
  )
}
