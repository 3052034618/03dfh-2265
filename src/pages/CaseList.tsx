import { useEffect, useState } from 'react'
import {
  Table, Button, Input, Select, Tag, Space, Modal, Form, message, Popconfirm,
  Card, Row, Col, Statistic
} from 'antd'
import { PlusOutlined, SearchOutlined, EditOutlined, DeleteOutlined, RightOutlined, PhoneOutlined, FileTextOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import type { CaseItem } from '../types'
import { useAppStore } from '../store/app'

const statusColors: Record<string, string> = {
  pending: 'default',
  processing: 'processing',
  completed: 'success',
  closed: 'default',
}

const statusLabels: Record<string, string> = {
  pending: '待处理',
  processing: '处理中',
  completed: '已完成',
  closed: '已结案',
}

export default function CaseList() {
  const [cases, setCases] = useState<CaseItem[]>([])
  const [loading, setLoading] = useState(false)
  const [keyword, setKeyword] = useState('')
  const [statusFilter, setStatusFilter] = useState<string | undefined>()
  const [modalOpen, setModalOpen] = useState(false)
  const [editingCase, setEditingCase] = useState<CaseItem | null>(null)
  const [form] = Form.useForm()
  const { setCurrentCase, setCurrentWindow, refreshTrigger } = useAppStore()

  const loadCases = async () => {
    setLoading(true)
    try {
      const data = await window.electronAPI.getCases({ status: statusFilter, keyword: keyword || undefined })
      setCases(data as CaseItem[])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCases()
  }, [keyword, statusFilter, refreshTrigger])

  const handleOpenCase = (record: CaseItem) => {
    setCurrentCase(record)
    setCurrentWindow('timeline')
  }

  const handleAdd = () => {
    setEditingCase(null)
    form.resetFields()
    setModalOpen(true)
  }

  const handleEdit = (record: CaseItem) => {
    setEditingCase(record)
    form.setFieldsValue(record)
    setModalOpen(true)
  }

  const handleDelete = async (id: string) => {
    await window.electronAPI.deleteCase(id)
    message.success('删除成功')
    loadCases()
  }

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields()
      if (editingCase) {
        await window.electronAPI.updateCase(editingCase.id, values)
        message.success('更新成功')
      } else {
        await window.electronAPI.createCase(values)
        message.success('创建成功')
      }
      setModalOpen(false)
      loadCases()
    } catch {}
  }

  const stats = {
    total: cases.length,
    pending: cases.filter(c => c.status === 'pending').length,
    processing: cases.filter(c => c.status === 'processing').length,
    completed: cases.filter(c => c.status === 'completed').length,
  }

  const columns: ColumnsType<CaseItem> = [
    {
      title: '案件编号',
      dataIndex: 'case_no',
      width: 140,
      render: (t) => <span style={{ fontFamily: 'monospace', color: '#1677ff' }}>{t}</span>,
    },
    { title: '顾客姓名', dataIndex: 'customer_name', width: 100 },
    {
      title: '联系电话',
      dataIndex: 'customer_phone',
      width: 140,
      render: (t) => t ? (
        <Space><PhoneOutlined style={{ color: '#52c41a' }} />{t}</Space>
      ) : '-',
    },
    { title: '订单号', dataIndex: 'order_no', width: 140 },
    { title: '争议项目', dataIndex: 'project_name', width: 160 },
    { title: '咨询师', dataIndex: 'counselor', width: 100 },
    { title: '主刀医生', dataIndex: 'doctor', width: 100 },
    {
      title: '状态',
      dataIndex: 'status',
      width: 90,
      render: (s) => <Tag color={statusColors[s] as any}>{statusLabels[s]}</Tag>,
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      width: 170,
      render: (t) => new Date(t).toLocaleString('zh-CN'),
    },
    {
      title: '操作',
      width: 200,
      fixed: 'right',
      render: (_, record) => (
        <Space size="small">
          <Button type="link" size="small" icon={<RightOutlined />} onClick={() => handleOpenCase(record)}>
            处理
          </Button>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEdit(record)}>
            编辑
          </Button>
          <Popconfirm title="确定删除？" onConfirm={() => handleDelete(record.id)}>
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={6}>
          <Card><Statistic title="案件总数" value={stats.total} prefix={<FileTextOutlined />} /></Card>
        </Col>
        <Col span={6}>
          <Card><Statistic title="待处理" value={stats.pending} valueStyle={{ color: '#faad14' }} /></Card>
        </Col>
        <Col span={6}>
          <Card><Statistic title="处理中" value={stats.processing} valueStyle={{ color: '#1677ff' }} /></Card>
        </Col>
        <Col span={6}>
          <Card><Statistic title="已完成" value={stats.completed} valueStyle={{ color: '#52c41a' }} /></Card>
        </Col>
      </Row>

      <div className="page-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
          <Space>
            <Input
              placeholder="搜索姓名/电话/订单号/案件编号"
              prefix={<SearchOutlined />}
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              style={{ width: 320 }}
              allowClear
            />
            <Select
              placeholder="按状态筛选"
              value={statusFilter}
              onChange={setStatusFilter}
              style={{ width: 140 }}
              allowClear
            >
              <Select.Option value="pending">待处理</Select.Option>
              <Select.Option value="processing">处理中</Select.Option>
              <Select.Option value="completed">已完成</Select.Option>
              <Select.Option value="closed">已结案</Select.Option>
            </Select>
          </Space>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            新建案件
          </Button>
        </div>

        <Table
          columns={columns}
          dataSource={cases}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1200 }}
          pagination={{ pageSize: 10, showSizeChanger: true, showTotal: (t) => `共 ${t} 条` }}
          onRow={(record) => ({
            onDoubleClick: () => handleOpenCase(record),
          })}
        />
      </div>

      <Modal
        title={editingCase ? '编辑案件' : '新建案件'}
        open={modalOpen}
        onOk={handleSubmit}
        onCancel={() => setModalOpen(false)}
        width={640}
        okText="保存"
        cancelText="取消"
      >
        <Form form={form} layout="vertical">
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="customer_name" label="顾客姓名" rules={[{ required: true, message: '请输入姓名' }]}>
                <Input placeholder="请输入顾客姓名" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="customer_phone" label="联系电话" rules={[{ required: true, message: '请输入电话' }]}>
                <Input placeholder="请输入手机号码" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="order_no" label="关联订单号">
                <Input placeholder="选填" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="project_name" label="争议项目" rules={[{ required: true, message: '请输入项目' }]}>
                <Input placeholder="如：双眼皮修复、鼻综合等" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="counselor" label="对接咨询师">
                <Input placeholder="选填" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="doctor" label="主刀医生">
                <Input placeholder="选填" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="complaint_content" label="投诉内容摘要">
            <Input.TextArea rows={4} placeholder="请简要描述顾客投诉或争议的主要内容..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
