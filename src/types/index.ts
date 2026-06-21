export interface CaseItem {
  id: string
  case_no: string
  customer_name: string
  customer_phone: string
  order_no: string
  project_name: string
  complaint_content: string
  counselor: string
  doctor: string
  status: 'pending' | 'processing' | 'completed' | 'closed'
  result?: string
  created_at: string
  updated_at: string
}

export interface Recording {
  id: string
  case_id: string
  file_name: string
  file_path: string
  duration: number
  source: string
  record_time: string
  created_at: string
}

export type NodeType = 'promise' | 'refund' | 'qualification' | 'risk' | 'other'
export type RiskLevel = 'normal' | 'warning' | 'danger'

export interface TimelineNode {
  id: string
  recording_id: string
  start_time: number
  end_time?: number
  node_type: NodeType
  content: string
  speaker: string
  risk_level: RiskLevel
  created_at: string
}

export interface NodeComment {
  id: string
  node_id: string
  author: string
  content: string
  role: string
  created_at: string
}

export interface Evidence {
  id: string
  case_id: string
  type: 'chat' | 'diagnosis' | 'contract' | 'other'
  title: string
  file_path?: string
  content?: string
  description: string
  created_at: string
}

export interface ComplianceRule {
  id: string
  category: string
  keyword: string
  description: string
  penalty: string
  is_active: number
  created_at: string
}

export interface ComplianceIssue {
  rule: ComplianceRule
  matched: string
  position: number
}

export interface Arbitration {
  id: string
  case_id: string
  dispute_summary: string
  customer_understanding: string
  counselor_statement: string
  difference_analysis: string
  compliance_issues: string
  conclusion: string
  handling_suggestion: string
  template_id?: string
  created_at: string
  updated_at: string
}

export interface ProcessingTemplate {
  id: string
  title: string
  category: string
  content: string
  usage_count: number
  created_at: string
}

export type WindowKey = 'cases' | 'timeline' | 'evidence' | 'compliance' | 'arbitration' | 'report'

declare global {
  interface Window {
    electronAPI: {
      openFile: (options: any) => Promise<any>
      getCases: (params?: { status?: string; keyword?: string }) => Promise<CaseItem[]>
      createCase: (data: any) => Promise<CaseItem>
      updateCase: (id: string, data: any) => Promise<CaseItem>
      deleteCase: (id: string) => Promise<boolean>
      getCaseById: (id: string) => Promise<CaseItem>
      searchRecordings: (params: { phone?: string; orderNo?: string }) => Promise<Recording[]>
      getRecordings: (caseId: string) => Promise<Recording[]>
      addRecording: (data: any) => Promise<Recording>
      deleteRecording: (id: string) => Promise<boolean>
      getTimelineNodes: (recordingId: string) => Promise<TimelineNode[]>
      addTimelineNode: (data: any) => Promise<TimelineNode>
      updateTimelineNode: (id: string, data: any) => Promise<TimelineNode>
      deleteTimelineNode: (id: string) => Promise<boolean>
      getNodeComments: (nodeId: string) => Promise<NodeComment[]>
      addNodeComment: (data: any) => Promise<NodeComment>
      deleteNodeComment: (id: string) => Promise<boolean>
      getEvidences: (caseId: string) => Promise<Evidence[]>
      addEvidence: (data: any) => Promise<Evidence>
      deleteEvidence: (id: string) => Promise<boolean>
      getComplianceRules: () => Promise<ComplianceRule[]>
      addComplianceRule: (data: any) => Promise<ComplianceRule>
      updateComplianceRule: (id: string, data: any) => Promise<ComplianceRule>
      deleteComplianceRule: (id: string) => Promise<boolean>
      checkCompliance: (text: string) => Promise<ComplianceIssue[]>
      getArbitration: (caseId: string) => Promise<Arbitration>
      saveArbitration: (caseId: string, data: any) => Promise<Arbitration>
      getProcessingTemplates: () => Promise<ProcessingTemplate[]>
      addProcessingTemplate: (data: any) => Promise<ProcessingTemplate>
      deleteProcessingTemplate: (id: string) => Promise<boolean>
      updateCaseStatus: (caseId: string, status: string, result?: string) => Promise<CaseItem>
      getCaseStatus: (caseId: string) => Promise<{ status: string; result?: string }>
    }
  }
}
