import { useEffect, useState } from 'react'
import {
  Card, Button, Input, Form, Row, Col, message, Select, Tag, Modal,
  List, Divider, Space, Alert, Empty
} from 'antd'
import {
  SaveOutlined, PlusOutlined, UserOutlined, MessageOutlined,
  AlertOutlined, FileTextOutlined, CheckSquareOutlined, BookOutlined,
  ThunderboltOutlined
} from '@ant-design/icons'
import type { Arbitration, ProcessingTemplate } from '../types'
import { useAppStore } from '../store/app'

export default function ArbitrationPage() {
  const { currentCase, refreshTrigger, triggerRefresh } = useAppStore()
  const [form] = Form.useForm()
  const [templates, setTemplates] = useState<ProcessingTemplate[]>([])
  const [templateModalOpen, setTemplateModalOpen] = useState(false)
  const [templateForm] = Form.useForm()
  const [saving, setSaving] = useState(false)

  const loadData = async () => {
    if (!currentCase) return
    const arb = await window.electronAPI.getArbitration(currentCase.id)
    if (arb) {
      form.setFieldsValue(arb)
    }
    const tpls = await window.electronAPI.getProcessingTemplates()
    setTemplates(tpls as ProcessingTemplate[])
  }

  useEffect(() => {
    loadData()
  }, [currentCase, refreshTrigger])

  const handleSave = async () => {
    try {
      const values = await form.validateFields()
      setSaving(true)
      await window.electronAPI.saveArbitration(currentCase!.id, values)
      message.success('仲裁结论已保存')
      triggerRefresh()
    } catch (e) {
      console.error(e)
    } finally {
      setSaving(false)
    }
  }

  const handleUseTemplate = (tpl: ProcessingTemplate) => {
    const current = form.getFieldValue('handling_suggestion') || ''
    form.setFieldsValue({
      handling_suggestion: current + (current ? '\n\n' : '') + `【${tpl.title}】\n${tpl.content}`,
      template_id: tpl.id,
    })
    message.success(`已套用模板: ${tpl.title}`)
  }

  const handleAddTemplate = async () => {
    try {
      const values = await templateForm.validateFields()
      await window.electronAPI.addProcessingTemplate(values)
      message.success('模板已添加')
      setTemplateModalOpen(false)
      templateForm.resetFields()
      loadData()
    } catch {}
  }

  const handleSaveCurrentAsTemplate = () => {
    const suggestion = form.getFieldValue('handling_suggestion')
    if (!suggestion?.trim()) {
      message.warning('请先填写处理建议再保存为模板')
      return
    }
    templateForm.setFieldsValue({ content: suggestion })
    setTemplateModalOpen(true)
  }

  return (
    <div>
      <Alert
        type="info"
        showIcon
        icon={<AlertOutlined />}
        style={{ marginBottom: 16 }}
        message="请详细记录顾客实际理解与咨询师表述的差异，形成客观的仲裁结论，为后续处理提供依据"
      />

      <Row gutter={16}>
        <Col span={16}>
          <div className="page-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div className="page-title" style={{ marginBottom: 0 }}>📋 仲裁结论记录</div>
              <Space>
                <Button icon={<FileTextOutlined />} onClick={handleSaveCurrentAsTemplate}>
                  保存为处理口径
                </Button>
                <Button type="primary" icon={<SaveOutlined />} onClick={handleSave} loading={saving}>
                  保存仲裁结论
                </Button>
              </Space>
            </div>

            <Form form={form} layout="vertical">
              <Form.Item
                name="dispute_summary"
                label={
                  <span>
                    <AlertOutlined style={{ marginRight: 4 }} />
                    争议摘要
                  </span>
                }
                rules={[{ required: true, message: '请填写争议摘要' }]}
              >
                <Input.TextArea
                  rows={3}
                  placeholder="请简要概括本次争议的核心内容，包括事件经过、顾客诉求、双方分歧点等..."
                />
              </Form.Item>

              <Divider orientation="left" plain>
                <Tag color="blue">双方表述对比</Tag>
              </Divider>

              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item
                    name="customer_understanding"
                    label={
                      <span>
                        <UserOutlined style={{ color: '#1677ff', marginRight: 4 }} />
                        顾客实际理解
                      </span>
                    }
                    rules={[{ required: true, message: '请填写顾客理解' }]}
                  >
                    <Input.TextArea
                      rows={6}
                      placeholder="记录顾客实际理解的内容，如：顾客认为咨询师承诺完全无痛、术后无恢复期、效果永久保持..."
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="counselor_statement"
                    label={
                      <span>
                        <MessageOutlined style={{ color: '#52c41a', marginRight: 4 }} />
                        咨询师表述
                      </span>
                    }
                    rules={[{ required: true, message: '请填写咨询师表述' }]}
                  >
                    <Input.TextArea
                      rows={6}
                      placeholder="根据录音/聊天记录整理咨询师实际表述内容，注意与顾客理解进行对照..."
                    />
                  </Form.Item>
                </Col>
              </Row>

              <Form.Item
                name="difference_analysis"
                label={
                  <span>
                    <ThunderboltOutlined style={{ color: '#faad14', marginRight: 4 }} />
                    差异分析
                  </span>
                }
                rules={[{ required: true, message: '请填写差异分析' }]}
              >
                <Input.TextArea
                  rows={4}
                  placeholder="分析顾客理解与咨询师表述之间的差异点，判断是沟通误解、表述模糊还是违规承诺..."
                />
              </Form.Item>

              <Form.Item
                name="compliance_issues"
                label={
                  <span>
                    <AlertOutlined style={{ color: '#ff4d4f', marginRight: 4 }} />
                    合规问题汇总
                  </span>
                }
              >
                <Input.TextArea
                  rows={3}
                  placeholder="根据合规核对结果，汇总发现的违规表述，如：使用绝对化用语(保证、无痛等)、未充分告知风险等..."
                />
              </Form.Item>

              <Divider orientation="left" plain>
                <Tag color="purple">仲裁结论</Tag>
              </Divider>

              <Form.Item
                name="conclusion"
                label={
                  <span>
                    <CheckSquareOutlined style={{ marginRight: 4 }} />
                    仲裁结论
                  </span>
                }
                rules={[{ required: true, message: '请填写仲裁结论' }]}
              >
                <Input.TextArea
                  rows={3}
                  placeholder="客观公正的仲裁结论：如确认存在违规承诺、属于沟通误解、证据不足无法判定等..."
                />
              </Form.Item>

              <Form.Item
                name="handling_suggestion"
                label={
                  <span>
                    <BookOutlined style={{ marginRight: 4 }} />
                    处理建议 / 回访口径
                  </span>
                }
                rules={[{ required: true, message: '请填写处理建议' }]}
              >
                <Input.TextArea
                  rows={5}
                  placeholder="具体处理建议，包括给顾客的回访话术、内部整改意见、后续跟进措施等。可从右侧选择已沉淀的处理口径..."
                />
              </Form.Item>
            </Form>
          </div>
        </Col>

        <Col span={8}>
          <Card
            title="📚 可复用处理口径"
            size="small"
            extra={
              <Button type="link" size="small" icon={<PlusOutlined />} onClick={() => setTemplateModalOpen(true)}>
                新建
              </Button>
            }
          >
            {templates.length === 0 ? (
              <Empty description="暂无处理口径" style={{ padding: '20px 0' }} />
            ) : (
              <List
                size="small"
                dataSource={templates}
                renderItem={(tpl) => (
                  <List.Item
                    style={{ display: 'block', padding: '12px 0', borderBottom: '1px solid #f0f0f0' }}
                    actions={[
                      <Button type="link" size="small" onClick={() => handleUseTemplate(tpl)}>
                        套用
                      </Button>
                    ]}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <span style={{ fontWeight: 500 }}>{tpl.title}</span>
                      {tpl.category && <Tag color="blue" style={{ margin: 0 }}>{tpl.category}</Tag>}
                    </div>
                    <div style={{ fontSize: 12, color: '#8c8c8c', lineHeight: 1.6 }}>
                      {tpl.content.length > 80 ? tpl.content.slice(0, 80) + '...' : tpl.content}
                    </div>
                    <div style={{ fontSize: 11, color: '#bfbfbf', marginTop: 4 }}>
                      使用 {tpl.usage_count} 次 · {new Date(tpl.created_at).toLocaleDateString('zh-CN')}
                    </div>
                  </List.Item>
                )}
              />
            )}
          </Card>
        </Col>
      </Row>

      <Modal
        title="新建处理口径模板"
        open={templateModalOpen}
        onOk={handleAddTemplate}
        onCancel={() => setTemplateModalOpen(false)}
        okText="保存"
        cancelText="取消"
        width={600}
      >
        <Form form={templateForm} layout="vertical">
          <Form.Item name="title" label="模板标题" rules={[{ required: true, message: '请输入标题' }]}>
            <Input placeholder="如：效果未达预期标准口径、退款协商标准口径等" />
          </Form.Item>
          <Form.Item name="category" label="模板分类">
            <Select allowClear>
              <Select.Option value="效果争议">效果争议</Select.Option>
              <Select.Option value="退款争议">退款争议</Select.Option>
              <Select.Option value="体验争议">体验争议</Select.Option>
              <Select.Option value="其他">其他</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item name="content" label="模板内容" rules={[{ required: true, message: '请输入内容' }]}>
            <Input.TextArea rows={6} placeholder="请输入标准处理口径的具体内容..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
