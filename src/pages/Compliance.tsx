import { useEffect, useState } from 'react'
import {
  Card, Button, Input, Table, Tag, Modal, Form, Select, message, Space,
  Row, Col, Statistic, Alert, Empty, Popconfirm, Switch, Typography
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import {
  PlusOutlined, SearchOutlined, CheckCircleOutlined,
  ExclamationCircleOutlined, WarningOutlined, EditOutlined, DeleteOutlined,
  ThunderboltOutlined
} from '@ant-design/icons'
import type { ComplianceRule, ComplianceIssue } from '../types'
import { useAppStore } from '../store/app'

const { Text } = Typography

const categoryColors: Record<string, string> = {
  '绝对化承诺': 'red',
  '效果承诺': 'orange',
  '退款条件': 'purple',
  '医生资质': 'blue',
  '术后风险': 'magenta',
  '其他': 'default',
}

export default function Compliance() {
  const { currentCase, refreshTrigger, triggerRefresh } = useAppStore()
  const [rules, setRules] = useState<ComplianceRule[]>([])
  const [checkText, setCheckText] = useState('')
  const [issues, setIssues] = useState<ComplianceIssue[]>([])
  const [modalOpen, setModalOpen] = useState(false)
  const [editingRule, setEditingRule] = useState<ComplianceRule | null>(null)
  const [form] = Form.useForm()
  const [checked, setChecked] = useState(false)

  const loadRules = async () => {
    const data = await window.electronAPI.getComplianceRules()
    setRules(data as ComplianceRule[])
  }

  useEffect(() => {
    loadRules()
  }, [refreshTrigger])

  const handleCheck = async () => {
    if (!checkText.trim()) {
      message.warning('请输入或粘贴需要检查的文本内容')
      return
    }
    const result = await window.electronAPI.checkCompliance(checkText)
    setIssues(result as ComplianceIssue[])
    setChecked(true)
    message.info(`检测完成，发现 ${result.length} 处合规问题`)
  }

  const handleAddRule = () => {
    setEditingRule(null)
    form.resetFields()
    form.setFieldsValue({ is_active: true })
    setModalOpen(true)
  }

  const handleEditRule = (rule: ComplianceRule) => {
    setEditingRule(rule)
    form.setFieldsValue({ ...rule, is_active: !!rule.is_active })
    setModalOpen(true)
  }

  const handleSubmitRule = async () => {
    try {
      const values = await form.validateFields()
      if (editingRule) {
        await window.electronAPI.updateComplianceRule(editingRule.id, values)
        message.success('规则已更新')
      } else {
        await window.electronAPI.addComplianceRule(values)
        message.success('规则已添加')
      }
      setModalOpen(false)
      triggerRefresh()
      loadRules()
    } catch {}
  }

  const handleDeleteRule = async (id: string) => {
    await window.electronAPI.deleteComplianceRule(id)
    message.success('删除成功')
    loadRules()
  }

  const handleToggleRule = async (rule: ComplianceRule, active: boolean) => {
    await window.electronAPI.updateComplianceRule(rule.id, { ...rule, is_active: active ? 1 : 0 })
    loadRules()
  }

  const highlightText = () => {
    if (!checkText || issues.length === 0) return <div style={{ whiteSpace: 'pre-wrap' }}>{checkText}</div>
    let result: any[] = []
    let lastIdx = 0
    const sortedIssues = [...issues].sort((a, b) => a.position - b.position)
    sortedIssues.forEach((issue, i) => {
      if (issue.position > lastIdx) {
        result.push(<span key={`t-${i}`}>{checkText.slice(lastIdx, issue.position)}</span>)
      }
      result.push(
        <span
          key={`h-${i}`}
          style={{
            background: '#fff1f0',
            border: '1px solid #ffa39e',
            borderRadius: 3,
            padding: '1px 4px',
            color: '#cf1322',
            margin: '0 1px',
          }}
          title={`${issue.rule.category}: ${issue.rule.description} (${issue.rule.penalty})`}
        >
          {issue.matched}
        </span>
      )
      lastIdx = issue.position + issue.matched.length
    })
    if (lastIdx < checkText.length) {
      result.push(<span key="end">{checkText.slice(lastIdx)}</span>)
    }
    return <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.9 }}>{result}</div>
  }

  const stats = {
    total: rules.length,
    danger: issues.filter((i) => i.rule.penalty === '严重违规').length,
    warning: issues.filter((i) => i.rule.penalty === '一般违规').length,
  }

  const issueColumns: ColumnsType<ComplianceIssue> = [
    {
      title: '匹配关键词',
      dataIndex: 'matched',
      width: 120,
      render: (t) => <Text strong type="danger">{t}</Text>,
    },
    {
      title: '违规分类',
      dataIndex: ['rule', 'category'],
      width: 120,
      render: (t) => <Tag color={categoryColors[t] || 'default'}>{t}</Tag>,
    },
    {
      title: '规则说明',
      dataIndex: ['rule', 'description'],
      ellipsis: true,
    },
    {
      title: '违规等级',
      dataIndex: ['rule', 'penalty'],
      width: 100,
      render: (t) => (
        <Tag color={t === '严重违规' ? 'red' : 'orange'} icon={
          t === '严重违规' ? <ThunderboltOutlined /> : <WarningOutlined />
        }>
          {t}
        </Tag>
      ),
    },
  ]

  const ruleColumns: ColumnsType<ComplianceRule> = [
    {
      title: '关键词',
      dataIndex: 'keyword',
      width: 140,
      render: (t) => <Text strong code>{t}</Text>,
    },
    {
      title: '分类',
      dataIndex: 'category',
      width: 120,
      render: (t) => <Tag color={categoryColors[t] || 'default'}>{t}</Tag>,
    },
    { title: '规则说明', dataIndex: 'description', ellipsis: true },
    {
      title: '处罚等级',
      dataIndex: 'penalty',
      width: 100,
      render: (t) => (
        <Tag color={t === '严重违规' ? 'red' : 'orange'}>{t}</Tag>
      ),
    },
    {
      title: '启用状态',
      dataIndex: 'is_active',
      width: 90,
      render: (v, r) => (
        <Switch checked={!!v} size="small" onChange={(c) => handleToggleRule(r, c)} />
      ),
    },
    {
      title: '操作',
      width: 140,
      render: (_, r) => (
        <Space>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEditRule(r)}>编辑</Button>
          <Popconfirm title="确定删除？" onConfirm={() => handleDeleteRule(r.id)}>
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={8}>
          <Card>
            <Statistic title="红线规则总数" value={stats.total} prefix={<CheckCircleOutlined style={{ color: '#52c41a' }} />} />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic
              title="检测到严重违规"
              value={stats.danger}
              valueStyle={{ color: '#cf1322' }}
              prefix={<ExclamationCircleOutlined />}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic
              title="检测到一般违规"
              value={stats.warning}
              valueStyle={{ color: '#fa8c16' }}
              prefix={<WarningOutlined />}
            />
          </Card>
        </Col>
      </Row>

      <Card
        title="📝 内容合规检测"
        size="small"
        style={{ marginBottom: 16 }}
        extra={
          <Space>
            <Button onClick={() => { setCheckText(''); setIssues([]); setChecked(false) }}>
              清空
            </Button>
            <Button type="primary" icon={<SearchOutlined />} onClick={handleCheck}>
              开始检测
            </Button>
          </Space>
        }
      >
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 12 }}
          message="将录音转写文字或聊天记录文本粘贴到下方，系统将自动对照红线清单检测是否存在绝对化承诺、效果承诺等违规表述"
        />
        <Input.TextArea
          value={checkText}
          onChange={(e) => { setCheckText(e.target.value); setChecked(false) }}
          rows={6}
          placeholder="请粘贴录音转写文字、聊天记录或其他需要检测合规性的文本内容..."
          style={{ marginBottom: 12, fontFamily: 'monospace', fontSize: 13 }}
        />
        {checked && (
          <Card
            size="small"
            title={
              <Space>
                <span>检测结果</span>
                <Tag color={issues.length > 0 ? 'red' : 'green'}>
                  {issues.length > 0 ? `发现 ${issues.length} 处问题` : '未发现违规'}
                </Tag>
              </Space>
            }
            style={{ background: issues.length > 0 ? '#fffbf0' : '#f6ffed' }}
          >
            {issues.length > 0 ? (
              <>
                <div style={{ padding: 12, background: 'white', borderRadius: 6, marginBottom: 12 }}>
                  {highlightText()}
                </div>
                <Table
                  columns={issueColumns}
                  dataSource={issues}
                  rowKey={(_, i) => String(i)}
                  size="small"
                  pagination={false}
                />
              </>
            ) : (
              <Empty description="该文本未检测到违规表述" />
            )}
          </Card>
        )}
      </Card>

      <div className="page-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div className="page-title" style={{ marginBottom: 0 }}>🏷️ 机构红线清单管理</div>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAddRule}>
            添加规则
          </Button>
        </div>
        <Table
          columns={ruleColumns}
          dataSource={rules}
          rowKey="id"
          size="small"
          pagination={{ pageSize: 8 }}
        />
      </div>

      <Modal
        title={editingRule ? '编辑红线规则' : '添加红线规则'}
        open={modalOpen}
        onOk={handleSubmitRule}
        onCancel={() => setModalOpen(false)}
        okText="保存"
        cancelText="取消"
      >
        <Form form={form} layout="vertical">
          <Form.Item name="category" label="规则分类" rules={[{ required: true }]}>
            <Select>
              <Select.Option value="绝对化承诺">绝对化承诺</Select.Option>
              <Select.Option value="效果承诺">效果承诺</Select.Option>
              <Select.Option value="退款条件">退款条件</Select.Option>
              <Select.Option value="医生资质">医生资质</Select.Option>
              <Select.Option value="术后风险">术后风险</Select.Option>
              <Select.Option value="其他">其他</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item name="keyword" label="关键词" rules={[{ required: true, message: '请输入关键词' }]}>
            <Input placeholder="如：保证、无痛、100%、永久等" />
          </Form.Item>
          <Form.Item name="description" label="规则说明" rules={[{ required: true }]}>
            <Input.TextArea rows={2} placeholder="请详细描述该规则的具体要求" />
          </Form.Item>
          <Form.Item name="penalty" label="处罚等级" rules={[{ required: true }]}>
            <Select>
              <Select.Option value="严重违规">严重违规</Select.Option>
              <Select.Option value="一般违规">一般违规</Select.Option>
              <Select.Option value="提示">提示</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item name="is_active" label="是否启用" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
