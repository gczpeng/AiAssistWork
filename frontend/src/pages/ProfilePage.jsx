import { useEffect, useState } from 'react'
import { Form, Input, Button, Card, Row, Col, message, Divider, Typography } from 'antd'
import { UserOutlined, BankOutlined, PhoneOutlined } from '@ant-design/icons'
import { getProfile, createProfile, updateProfile } from '../api/profileApi'

const { Title } = Typography

// MVP 阶段固定使用 userId=1
const DEFAULT_USER_ID = 1

export default function ProfilePage() {
  const [form] = Form.useForm()
  const [loading, setLoading] = useState(false)
  const [userId, setUserId] = useState(null)

  useEffect(() => {
    loadProfile()
  }, [])

  async function loadProfile() {
    try {
      const data = await getProfile(DEFAULT_USER_ID)
      if (data) {
        setUserId(data.id)
        form.setFieldsValue(data)
      }
    } catch {
      // 用户不存在，留空表单让用户填写
      setUserId(null)
    }
  }

  async function handleSave(values) {
    setLoading(true)
    try {
      if (userId) {
        await updateProfile(userId, values)
        message.success('个人信息已更新')
      } else {
        const data = await createProfile(values)
        setUserId(data.id)
        message.success('个人信息已保存')
      }
    } catch {
      // 错误已在拦截器中处理
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ maxWidth: 800 }}>
      <Title level={4}>个人信息维护</Title>
      <Card>
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSave}
          initialValues={{
            name: '',
            department: '',
            employee_no: '',
            phone: '',
            email: '',
            bank_name: '',
            bank_account: '',
            account_name: '',
            default_approver: '',
            default_cost_center: '',
          }}
        >
          <Divider orientation="left" plain>
            <UserOutlined /> 基本信息
          </Divider>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item label="姓名" name="name" rules={[{ required: true, message: '请输入姓名' }]}>
                <Input placeholder="请输入姓名" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="部门" name="department">
                <Input placeholder="请输入部门" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="工号" name="employee_no">
                <Input placeholder="请输入工号" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={8}>
              <Form.Item label="联系电话" name="phone">
                <Input prefix={<PhoneOutlined />} placeholder="请输入联系电话" />
              </Form.Item>
            </Col>
            <Col span={16}>
              <Form.Item label="邮箱" name="email">
                <Input placeholder="请输入邮箱" />
              </Form.Item>
            </Col>
          </Row>

          <Divider orientation="left" plain>
            <BankOutlined /> 银行信息
          </Divider>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item label="开户银行" name="bank_name">
                <Input placeholder="如：工商银行" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="银行卡号" name="bank_account">
                <Input placeholder="请输入银行卡号" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="账户名" name="account_name">
                <Input placeholder="请输入账户名" />
              </Form.Item>
            </Col>
          </Row>

          <Divider orientation="left" plain>其他</Divider>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item label="常用审批人" name="default_approver">
                <Input placeholder="请输入审批人" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="常用成本中心" name="default_cost_center">
                <Input placeholder="请输入成本中心" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item>
            <Button type="primary" htmlType="submit" loading={loading} size="large">
              保存信息
            </Button>
          </Form.Item>
        </Form>
      </Card>
    </div>
  )
}
