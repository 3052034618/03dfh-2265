import { useAppStore } from './store/app'
import CaseList from './pages/CaseList'
import Timeline from './pages/Timeline'
import Evidence from './pages/Evidence'
import Compliance from './pages/Compliance'
import Arbitration from './pages/Arbitration'
import Report from './pages/Report'
import {
  FolderOpen, Timeline as TimelineIcon, FileText, ShieldCheck,
  Scale, FileOutput
} from 'lucide-react'
import { Tag, Empty } from 'antd'

const windowConfig = [
  { key: 'cases' as const, label: '案件箱', icon: FolderOpen },
  { key: 'timeline' as const, label: '录音时间轴', icon: TimelineIcon },
  { key: 'evidence' as const, label: '证据摘录', icon: FileText },
  { key: 'compliance' as const, label: '合规核对', icon: ShieldCheck },
  { key: 'arbitration' as const, label: '仲裁结论', icon: Scale },
  { key: 'report' as const, label: '导出报告', icon: FileOutput },
]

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

function App() {
  const { currentWindow, setCurrentWindow, currentCase } = useAppStore()

  const renderContent = () => {
    if (currentWindow === 'cases') return <CaseList />
    if (!currentCase && currentWindow !== 'cases') {
      return (
        <div className="page-card" style={{ textAlign: 'center', padding: '60px 20px' }}>
          <Empty description="请先从案件箱选择一个案件" />
        </div>
      )
    }
    switch (currentWindow) {
      case 'timeline': return <Timeline />
      case 'evidence': return <Evidence />
      case 'compliance': return <Compliance />
      case 'arbitration': return <Arbitration />
      case 'report': return <Report />
      default: return <CaseList />
    }
  }

  return (
    <div className="app-container">
      <div className="app-header">
        <h1>🏥 医美录音仲裁质检工具</h1>
        <div style={{ fontSize: 13, opacity: 0.85 }}>
          客服部 · 法务合规 · 院长办公
        </div>
      </div>

      {currentCase && currentWindow !== 'cases' && (
        <div className="case-info-bar">
          <span><span className="label">案件编号：</span><span className="value">{currentCase.case_no}</span></span>
          <span><span className="label">顾客：</span><span className="value">{currentCase.customer_name || '-'}</span></span>
          <span><span className="label">手机：</span><span className="value">{currentCase.customer_phone || '-'}</span></span>
          <span><span className="label">项目：</span><span className="value">{currentCase.project_name || '-'}</span></span>
          <Tag color={statusColors[currentCase.status] as any} style={{ marginLeft: 'auto' }}>
            {statusLabels[currentCase.status]}
          </Tag>
        </div>
      )}

      <div className="window-tabs">
        {windowConfig.map((w) => {
          const Icon = w.icon
          return (
            <div
              key={w.key}
              className={`window-tab ${currentWindow === w.key ? 'active' : ''}`}
              onClick={() => setCurrentWindow(w.key)}
            >
              <Icon size={16} />
              {w.label}
            </div>
          )
        })}
      </div>

      <div className="content-area">
        {renderContent()}
      </div>
    </div>
  )
}

export default App
