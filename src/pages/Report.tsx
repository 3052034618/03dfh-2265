import { useEffect, useState } from 'react'
import {
  Card, Button, Select, Tag, message, Space, Row, Col, Divider,
  DatePicker, Radio, Modal, Form, Input, Steps, Result
} from 'antd'
import {
  PrinterOutlined, FileTextOutlined, ExportOutlined,
  CheckCircleOutlined, ClockCircleOutlined, SendOutlined,
  FilePdfOutlined
} from '@ant-design/icons'
import type { Arbitration, TimelineNode, Recording, Evidence, CaseItem } from '../types'
import { useAppStore } from '../store/app'

const { RangePicker } = DatePicker
const { Step } = Steps

export default function Report() {
  const { currentCase, triggerRefresh } = useAppStore()
  const [arbitration, setArbitration] = useState<Arbitration | null>(null)
  const [nodes, setNodes] = useState<TimelineNode[]>([])
  const [recordings, setRecordings] = useState<Recording[]>([])
  const [evidences, setEvidences] = useState<Evidence[]>([])
  const [reportType, setReportType] = useState<'director' | 'callback'>('director')
  const [statusModalOpen, setStatusModalOpen] = useState(false)
  const [statusForm] = Form.useForm()
  const [currentStatus, setCurrentStatus] = useState<{ status: string; result?: string } | null>(null)

  const nodeTypeLabels: Record<string, string> = {
    promise: '承诺效果',
    refund: '退款条件',
    qualification: '医生资质',
    risk: '术后风险',
    other: '其他',
  }

  const riskLabels: Record<string, string> = {
    normal: '正常',
    warning: '需关注',
    danger: '高风险',
  }

  const riskColors: Record<string, string> = {
    normal: 'success',
    warning: 'warning',
    danger: 'error',
  }

  const loadData = async () => {
    if (!currentCase) return
    const [arb, recs, evs] = await Promise.all([
      window.electronAPI.getArbitration(currentCase.id),
      window.electronAPI.getRecordings(currentCase.id),
      window.electronAPI.getEvidences(currentCase.id),
    ])
    setArbitration(arb as Arbitration)
    setRecordings(recs as Recording[])

    const allNodes: TimelineNode[] = []
    for (const r of recs as Recording[]) {
      const ns = await window.electronAPI.getTimelineNodes(r.id)
      allNodes.push(...(ns as TimelineNode[]))
    }
    setNodes(allNodes)
    setEvidences(evs as Evidence[])

    const status = await window.electronAPI.getCaseStatus(currentCase.id)
    setCurrentStatus(status)
  }

  useEffect(() => {
    loadData()
  }, [currentCase])

  const handlePrint = () => {
    window.print()
  }

  const handleExport = () => {
    const reportContent = generateReportText()
    const blob = new Blob([reportContent], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${currentCase?.case_no || 'report'}_仲裁报告.txt`
    a.click()
    URL.revokeObjectURL(url)
    message.success('报告已导出')
  }

  const generateReportText = () => {
    const c = currentCase!
    const lines = [
      '==========================================',
      '        医美纠纷仲裁质检报告',
      '==========================================',
      '',
      `【案件编号】${c.case_no}`,
      `【生成时间】${new Date().toLocaleString('zh-CN')}`,
      `【报告类型】${reportType === 'director' ? '院长会报告' : '客服回访报告'}`,
      '',
      '---------- 基本信息 ----------',
      `顾客姓名：${c.customer_name || '-'}`,
      `联系电话：${c.customer_phone || '-'}`,
      `关联订单：${c.order_no || '-'}`,
      `争议项目：${c.project_name || '-'}`,
      `对接咨询师：${c.counselor || '-'}`,
      `主刀医生：${c.doctor || '-'}`,
      '',
      '---------- 投诉内容 ----------',
      c.complaint_content || '(无)',
      '',
      '---------- 关键节点摘录 ----------',
    ]

    if (nodes.length === 0) {
      lines.push('(暂无标记节点)')
    } else {
      nodes.forEach((n, i) => {
        lines.push(`${i + 1}. [${nodeTypeLabels[n.node_type]}][${riskLabels[n.risk_level]}] ${formatTime(n.start_time)}`)
        lines.push(`   发言人：${n.speaker || '-'}`)
        lines.push(`   内容：${n.content || '-'}`)
        lines.push('')
      })
    }

    if (arbitration) {
      lines.push('---------- 仲裁结论 ----------')
      lines.push(`争议摘要：${arbitration.dispute_summary || '-'}`)
      lines.push('')
      lines.push(`顾客理解：${arbitration.customer_understanding || '-'}`)
      lines.push('')
      lines.push(`咨询师表述：${arbitration.counselor_statement || '-'}`)
      lines.push('')
      lines.push(`差异分析：${arbitration.difference_analysis || '-'}`)
      lines.push('')
      lines.push(`合规问题：${arbitration.compliance_issues || '(无)'}`)
      lines.push('')
      lines.push(`仲裁结论：${arbitration.conclusion || '-'}`)
      lines.push('')
      lines.push(`处理建议：${arbitration.handling_suggestion || '-'}`)
    }

    lines.push('')
    lines.push('==========================================')
    lines.push('               报告结束')
    lines.push('==========================================')

    return lines.join('\n')
  }

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60)
    const s = Math.floor(sec % 60)
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }

  const handleUpdateStatus = async () => {
    try {
      const values = await statusForm.validateFields()
      if (!currentCase) return
      await window.electronAPI.updateCaseStatus(currentCase.id, values.status, values.result)
      message.success('处理状态已更新')
      setStatusModalOpen(false)
      triggerRefresh()
      loadData()
    } catch {}
  }

  const getStepIndex = () => {
    switch (currentStatus?.status) {
      case 'pending': return 0
      case 'processing': return 1
      case 'completed': return 2
      case 'closed': return 3
      default: return 0
    }
  }

  const c = currentCase

  return (
    <div className="no-print">
      <Card
        size="small"
        style={{ marginBottom: 16 }}
        title="📤 报告设置与处理跟踪"
        extra={
          <Space>
            <Radio.Group value={reportType} onChange={(e) => setReportType(e.target.value)}>
              <Radio.Button value="director">院长会报告</Radio.Button>
              <Radio.Button value="callback">客服回访报告</Radio.Button>
            </Radio.Group>
            <Button icon={<PrinterOutlined />} onClick={handlePrint}>打印</Button>
            <Button icon={<FilePdfOutlined />} onClick={handleExport}>导出TXT</Button>
            <Button
              type="primary"
              icon={currentStatus?.status === 'closed' ? <CheckCircleOutlined /> : <SendOutlined />}
              onClick={() => {
                statusForm.setFieldsValue(currentStatus || { status: 'processing' })
                setStatusModalOpen(true)
              }}
            >
              {currentStatus?.status === 'closed' ? '查看处理结果' : '更新处理状态'}
            </Button>
          </Space>
        }
      >
        <Steps current={getStepIndex()} size="small">
          <Step title="待处理" icon={<ClockCircleOutlined />} />
          <Step title="处理中" icon={<ClockCircleOutlined />} />
          <Step title="已完成" icon={<CheckCircleOutlined />} />
          <Step title="已结案" icon={<CheckCircleOutlined />} />
        </Steps>
        {currentStatus?.result && (
          <Alert
            type="success"
            showIcon
            style={{ marginTop: 12 }}
            message={`处理结果：${currentStatus.result}`}
          />
        )}
      </Card>

      <div className="report-preview" id="report-print-area">
        <div className="report-header">
          <h2>{reportType === 'director' ? '医美纠纷仲裁质检报告（院长会）' : '顾客争议处理回访报告'}</h2>
          <div style={{ color: '#8c8c8c', fontSize: 13 }}>
            案件编号：{c?.case_no} &nbsp;|&nbsp;
            生成时间：{new Date().toLocaleString('zh-CN')}
          </div>
        </div>

        <div className="report-section">
          <h3>一、基本信息</h3>
          <Row gutter={24}>
            <Col span={12}>
              <p><strong>顾客姓名：</strong>{c?.customer_name || '-'}</p>
              <p><strong>联系电话：</strong>{c?.customer_phone || '-'}</p>
              <p><strong>关联订单：</strong>{c?.order_no || '-'}</p>
            </Col>
            <Col span={12}>
              <p><strong>争议项目：</strong>{c?.project_name || '-'}</p>
              <p><strong>对接咨询师：</strong>{c?.counselor || '-'}</p>
              <p><strong>主刀医生：</strong>{c?.doctor || '-'}</p>
            </Col>
          </Row>
        </div>

        <Divider />

        <div className="report-section">
          <h3>二、投诉内容</h3>
          <p>{c?.complaint_content || '（无）'}</p>
        </div>

        {reportType === 'director' && (
          <>
            <Divider />
            <div className="report-section">
              <h3>三、关键节点摘录（录音时间轴）</h3>
              {nodes.length === 0 ? (
                <p style={{ color: '#8c8c8c' }}>（暂无标记节点）</p>
              ) : (
                <ol style={{ paddingLeft: 20 }}>
                  {nodes.map((n, i) => (
                    <li key={i} style={{ marginBottom: 10 }}>
                      <Space>
                        <Tag color={riskColors[n.risk_level]}>{riskLabels[n.risk_level]}</Tag>
                        <Tag>{nodeTypeLabels[n.node_type]}</Tag>
                        <span style={{ fontFamily: 'monospace' }}>{formatTime(n.start_time)}</span>
                        {n.speaker && <span style={{ color: '#8c8c8c' }}>发言人：{n.speaker}</span>}
                      </Space>
                      <p style={{ marginTop: 4, marginBottom: 0 }}>{n.content}</p>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            <Divider />
            <div className="report-section">
              <h3>四、证据清单</h3>
              {evidences.length === 0 ? (
                <p style={{ color: '#8c8c8c' }}>（暂无证据）</p>
              ) : (
                <ul style={{ paddingLeft: 20 }}>
                  {evidences.map((e, i) => (
                    <li key={i}>
                      <strong>[{e.type === 'chat' ? '聊天截图' : e.type === 'diagnosis' ? '面诊单' : e.type === 'contract' ? '合同/协议' : '其他证据'}]</strong>
                      &nbsp;{e.title}
                      {e.description && <span style={{ color: '#8c8c8c' }}> — {e.description}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}

        <Divider />
        <div className="report-section">
          <h3>{reportType === 'director' ? '五、双方表述对比' : '三、争议摘要'}</h3>
          <p>{arbitration?.dispute_summary || '（无）'}</p>
        </div>

        {reportType === 'director' && (
          <>
            <Row gutter={24}>
              <Col span={12}>
                <div className="report-section">
                  <h4 style={{ color: '#1677ff' }}>顾客实际理解</h4>
                  <p>{arbitration?.customer_understanding || '（无）'}</p>
                </div>
              </Col>
              <Col span={12}>
                <div className="report-section">
                  <h4 style={{ color: '#52c41a' }}>咨询师表述</h4>
                  <p>{arbitration?.counselor_statement || '（无）'}</p>
                </div>
              </Col>
            </Row>

            <Divider />
            <div className="report-section">
              <h3>六、差异分析</h3>
              <p>{arbitration?.difference_analysis || '（无）'}</p>
            </div>

            {arbitration?.compliance_issues && (
              <>
                <Divider />
                <div className="report-section">
                  <h3>七、合规问题</h3>
                  <p style={{ color: '#cf1322' }}>{arbitration.compliance_issues}</p>
                </div>
              </>
            )}

            <Divider />
            <div className="report-section">
              <h3>八、仲裁结论</h3>
              <p style={{ fontWeight: 500 }}>{arbitration?.conclusion || '（无）'}</p>
            </div>
          </>
        )}

        <Divider />
        <div className="report-section">
          <h3>{reportType === 'director' ? '九、处理建议' : '四、处理建议 / 回访口径'}</h3>
          <div style={{
            background: '#f6ffed',
            border: '1px solid #b7eb8f',
            borderRadius: 6,
            padding: '12px 16px',
            lineHeight: 1.9,
          }}>
            {arbitration?.handling_suggestion || '（暂无处理建议）'}
          </div>
        </div>

        {reportType === 'director' && (
          <>
            <Divider />
            <div style={{ marginTop: 40, textAlign: 'right', color: '#8c8c8c' }}>
              <p>质检人：____________</p>
              <p>日期：____________</p>
              <p style={{ marginTop: 20 }}>院长审批：____________</p>
            </div>
          </>
        )}
      </div>

      <Modal
        title="更新案件处理状态"
        open={statusModalOpen}
        onOk={handleUpdateStatus}
        onCancel={() => setStatusModalOpen(false)}
        okText="保存"
        cancelText="取消"
      >
        <Form form={statusForm} layout="vertical">
          <Form.Item name="status" label="案件状态" rules={[{ required: true }]}>
            <Select>
              <Select.Option value="pending">待处理</Select.Option>
              <Select.Option value="processing">处理中</Select.Option>
              <Select.Option value="completed">已完成</Select.Option>
              <Select.Option value="closed">已结案</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item name="result" label="处理结果描述">
            <Input.TextArea
              rows={3}
              placeholder="如：已与顾客达成和解，给予XX补偿；或顾客接受解释，撤回投诉等..."
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
