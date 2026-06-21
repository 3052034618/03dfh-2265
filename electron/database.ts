import Database from 'better-sqlite3'
import { app } from 'electron'
import path from 'path'
import fs from 'fs'
import { v4 as uuidv4 } from 'uuid'

let db: Database.Database

export function initDatabase() {
  const userDataPath = app.getPath('userData')
  const dbPath = path.join(userDataPath, 'arbitration.db')
  db = new Database(dbPath)
  db.pragma('journal_mode = WAL')
  createTables()
  seedInitialData()
}

function createTables() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS cases (
      id TEXT PRIMARY KEY,
      case_no TEXT UNIQUE NOT NULL,
      customer_name TEXT,
      customer_phone TEXT,
      order_no TEXT,
      project_name TEXT,
      complaint_content TEXT,
      counselor TEXT,
      doctor TEXT,
      status TEXT DEFAULT 'pending',
      result TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS recordings (
      id TEXT PRIMARY KEY,
      case_id TEXT NOT NULL,
      file_name TEXT NOT NULL,
      file_path TEXT NOT NULL,
      duration REAL DEFAULT 0,
      source TEXT,
      record_time DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS timeline_nodes (
      id TEXT PRIMARY KEY,
      recording_id TEXT NOT NULL,
      start_time REAL NOT NULL,
      end_time REAL,
      node_type TEXT NOT NULL,
      content TEXT,
      speaker TEXT,
      risk_level TEXT DEFAULT 'normal',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (recording_id) REFERENCES recordings(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS node_comments (
      id TEXT PRIMARY KEY,
      node_id TEXT NOT NULL,
      author TEXT NOT NULL,
      content TEXT NOT NULL,
      role TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (node_id) REFERENCES timeline_nodes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS evidences (
      id TEXT PRIMARY KEY,
      case_id TEXT NOT NULL,
      type TEXT NOT NULL,
      title TEXT,
      file_path TEXT,
      content TEXT,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS compliance_rules (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      keyword TEXT NOT NULL,
      description TEXT,
      penalty TEXT,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS arbitration (
      id TEXT PRIMARY KEY,
      case_id TEXT UNIQUE NOT NULL,
      dispute_summary TEXT,
      customer_understanding TEXT,
      counselor_statement TEXT,
      difference_analysis TEXT,
      compliance_issues TEXT,
      conclusion TEXT,
      handling_suggestion TEXT,
      template_id TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS processing_templates (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT,
      content TEXT NOT NULL,
      usage_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `)
}

function seedInitialData() {
  const ruleCount = db.prepare('SELECT COUNT(*) as count FROM compliance_rules').get() as { count: number }
  if (ruleCount.count === 0) {
    const rules = [
      { category: '绝对化承诺', keyword: '保证', description: '不得使用"保证"类绝对化用语', penalty: '严重违规' },
      { category: '绝对化承诺', keyword: '百分百', description: '不得使用"100%"类绝对化用语', penalty: '严重违规' },
      { category: '绝对化承诺', keyword: '无痛', description: '不得承诺完全无痛', penalty: '一般违规' },
      { category: '绝对化承诺', keyword: '无恢复期', description: '不得承诺无恢复期', penalty: '一般违规' },
      { category: '绝对化承诺', keyword: '永久', description: '不得承诺永久效果', penalty: '严重违规' },
      { category: '效果承诺', keyword: '一定', description: '不得承诺一定达到某种效果', penalty: '一般违规' },
      { category: '效果承诺', keyword: '肯定', description: '不得使用肯定性效果承诺', penalty: '一般违规' },
      { category: '退款条件', keyword: '随时退', description: '不得承诺随时退款', penalty: '一般违规' },
      { category: '医生资质', keyword: '专家', description: '不得随意使用"专家"称谓', penalty: '一般违规' },
      { category: '医生资质', keyword: '教授', description: '不得随意使用"教授"称谓', penalty: '一般违规' },
      { category: '术后风险', keyword: '没有风险', description: '不得隐瞒或否认手术风险', penalty: '严重违规' },
      { category: '术后风险', keyword: '绝对安全', description: '不得宣称绝对安全', penalty: '严重违规' },
    ]
    const insert = db.prepare('INSERT INTO compliance_rules (id, category, keyword, description, penalty) VALUES (?, ?, ?, ?, ?)')
    rules.forEach((r) => insert.run(uuidv4(), r.category, r.keyword, r.description, r.penalty))
  }

  const templateCount = db.prepare('SELECT COUNT(*) as count FROM processing_templates').get() as { count: number }
  if (templateCount.count === 0) {
    const templates = [
      { title: '效果未达预期标准口径', category: '效果争议', content: '尊敬的顾客，关于您反馈的效果问题，我们理解您的心情。医美效果因个人体质差异会有所不同，建议您回院复诊，我们的医师团队将为您评估并提供优化方案。' },
      { title: '退款协商标准口径', category: '退款争议', content: '尊敬的顾客，关于您提出的退款诉求，我们将严格按照双方签署的服务协议处理。建议您携带相关凭证到院，我们将安排专人与您协商解决。' },
      { title: '疼痛问题解释口径', category: '体验争议', content: '尊敬的顾客，关于您反馈的疼痛问题，治疗过程中的感受因人而异。我们的操作均符合规范流程，如您有不适建议及时回院复查。' },
    ]
    const insert = db.prepare('INSERT INTO processing_templates (id, title, category, content) VALUES (?, ?, ?, ?)')
    templates.forEach((t) => insert.run(uuidv4(), t.title, t.category, t.content))
  }
}

export const dbHandlers = {
  getCases: (params: { status?: string; keyword?: string } = {}) => {
    let sql = 'SELECT * FROM cases WHERE 1=1'
    const conditions: string[] = []
    const values: any[] = []
    if (params.status) {
      conditions.push('status = ?')
      values.push(params.status)
    }
    if (params.keyword) {
      conditions.push('(customer_name LIKE ? OR customer_phone LIKE ? OR order_no LIKE ? OR case_no LIKE ?)')
      const kw = `%${params.keyword}%`
      values.push(kw, kw, kw, kw)
    }
    if (conditions.length) sql += ' AND ' + conditions.join(' AND ')
    sql += ' ORDER BY created_at DESC'
    return db.prepare(sql).all(...values)
  },

  createCase: (data: any) => {
    const id = uuidv4()
    const caseNo = 'CASE' + Date.now().toString().slice(-8)
    db.prepare(`
      INSERT INTO cases (id, case_no, customer_name, customer_phone, order_no, project_name, complaint_content, counselor, doctor, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, caseNo, data.customer_name, data.customer_phone, data.order_no, data.project_name, data.complaint_content, data.counselor, data.doctor, 'pending')
    return db.prepare('SELECT * FROM cases WHERE id = ?').get(id)
  },

  updateCase: (id: string, data: any) => {
    db.prepare(`
      UPDATE cases SET customer_name=?, customer_phone=?, order_no=?, project_name=?, complaint_content=?, counselor=?, doctor=?, updated_at=CURRENT_TIMESTAMP
      WHERE id=?
    `).run(data.customer_name, data.customer_phone, data.order_no, data.project_name, data.complaint_content, data.counselor, data.doctor, id)
    return db.prepare('SELECT * FROM cases WHERE id = ?').get(id)
  },

  deleteCase: (id: string) => {
    db.prepare('DELETE FROM cases WHERE id = ?').run(id)
    return true
  },

  getCaseById: (id: string) => {
    return db.prepare('SELECT * FROM cases WHERE id = ?').get(id)
  },

  searchRecordings: (params: { phone?: string; orderNo?: string }) => {
    return db.prepare('SELECT * FROM recordings WHERE file_name LIKE ? OR file_name LIKE ?').all(
      `%${params.phone || ''}%`,
      `%${params.orderNo || ''}%`
    )
  },

  getRecordings: (caseId: string) => {
    return db.prepare('SELECT * FROM recordings WHERE case_id = ? ORDER BY created_at DESC').all(caseId)
  },

  addRecording: (data: any) => {
    const id = uuidv4()
    db.prepare(`
      INSERT INTO recordings (id, case_id, file_name, file_path, duration, source, record_time)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, data.case_id, data.file_name, data.file_path, data.duration || 0, data.source, data.record_time)
    return db.prepare('SELECT * FROM recordings WHERE id = ?').get(id)
  },

  deleteRecording: (id: string) => {
    db.prepare('DELETE FROM recordings WHERE id = ?').run(id)
    return true
  },

  getTimelineNodes: (recordingId: string) => {
    return db.prepare('SELECT * FROM timeline_nodes WHERE recording_id = ? ORDER BY start_time ASC').all(recordingId)
  },

  addTimelineNode: (data: any) => {
    const id = uuidv4()
    db.prepare(`
      INSERT INTO timeline_nodes (id, recording_id, start_time, end_time, node_type, content, speaker, risk_level)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, data.recording_id, data.start_time, data.end_time, data.node_type, data.content, data.speaker, data.risk_level || 'normal')
    return db.prepare('SELECT * FROM timeline_nodes WHERE id = ?').get(id)
  },

  updateTimelineNode: (id: string, data: any) => {
    db.prepare(`
      UPDATE timeline_nodes SET start_time=?, end_time=?, node_type=?, content=?, speaker=?, risk_level=?
      WHERE id=?
    `).run(data.start_time, data.end_time, data.node_type, data.content, data.speaker, data.risk_level, id)
    return db.prepare('SELECT * FROM timeline_nodes WHERE id = ?').get(id)
  },

  deleteTimelineNode: (id: string) => {
    db.prepare('DELETE FROM timeline_nodes WHERE id = ?').run(id)
    return true
  },

  getNodeComments: (nodeId: string) => {
    return db.prepare('SELECT * FROM node_comments WHERE node_id = ? ORDER BY created_at ASC').all(nodeId)
  },

  addNodeComment: (data: any) => {
    const id = uuidv4()
    db.prepare(`
      INSERT INTO node_comments (id, node_id, author, content, role)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, data.node_id, data.author, data.content, data.role)
    return db.prepare('SELECT * FROM node_comments WHERE id = ?').get(id)
  },

  deleteNodeComment: (id: string) => {
    db.prepare('DELETE FROM node_comments WHERE id = ?').run(id)
    return true
  },

  getEvidences: (caseId: string) => {
    return db.prepare('SELECT * FROM evidences WHERE case_id = ? ORDER BY created_at DESC').all(caseId)
  },

  addEvidence: (data: any) => {
    const id = uuidv4()
    db.prepare(`
      INSERT INTO evidences (id, case_id, type, title, file_path, content, description)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, data.case_id, data.type, data.title, data.file_path, data.content, data.description)
    return db.prepare('SELECT * FROM evidences WHERE id = ?').get(id)
  },

  deleteEvidence: (id: string) => {
    db.prepare('DELETE FROM evidences WHERE id = ?').run(id)
    return true
  },

  getComplianceRules: () => {
    return db.prepare('SELECT * FROM compliance_rules WHERE is_active = 1 ORDER BY category, keyword').all()
  },

  addComplianceRule: (data: any) => {
    const id = uuidv4()
    db.prepare(`
      INSERT INTO compliance_rules (id, category, keyword, description, penalty)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, data.category, data.keyword, data.description, data.penalty)
    return db.prepare('SELECT * FROM compliance_rules WHERE id = ?').get(id)
  },

  updateComplianceRule: (id: string, data: any) => {
    db.prepare(`
      UPDATE compliance_rules SET category=?, keyword=?, description=?, penalty=?, is_active=?
      WHERE id=?
    `).run(data.category, data.keyword, data.description, data.penalty, data.is_active ? 1 : 0, id)
    return db.prepare('SELECT * FROM compliance_rules WHERE id = ?').get(id)
  },

  deleteComplianceRule: (id: string) => {
    db.prepare('DELETE FROM compliance_rules WHERE id = ?').run(id)
    return true
  },

  checkCompliance: (text: string) => {
    const rules = db.prepare('SELECT * FROM compliance_rules WHERE is_active = 1').all() as any[]
    const issues: any[] = []
    rules.forEach((rule) => {
      if (text && text.includes(rule.keyword)) {
        issues.push({
          rule,
          matched: rule.keyword,
          position: text.indexOf(rule.keyword),
        })
      }
    })
    return issues
  },

  getArbitration: (caseId: string) => {
    return db.prepare('SELECT * FROM arbitration WHERE case_id = ?').get(caseId)
  },

  saveArbitration: (caseId: string, data: any) => {
    const existing = db.prepare('SELECT id FROM arbitration WHERE case_id = ?').get(caseId) as any
    if (existing) {
      db.prepare(`
        UPDATE arbitration SET dispute_summary=?, customer_understanding=?, counselor_statement=?,
        difference_analysis=?, compliance_issues=?, conclusion=?, handling_suggestion=?, template_id=?, updated_at=CURRENT_TIMESTAMP
        WHERE case_id=?
      `).run(data.dispute_summary, data.customer_understanding, data.counselor_statement,
        data.difference_analysis, data.compliance_issues, data.conclusion, data.handling_suggestion, data.template_id, caseId)
    } else {
      const id = uuidv4()
      db.prepare(`
        INSERT INTO arbitration (id, case_id, dispute_summary, customer_understanding, counselor_statement,
        difference_analysis, compliance_issues, conclusion, handling_suggestion, template_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, caseId, data.dispute_summary, data.customer_understanding, data.counselor_statement,
        data.difference_analysis, data.compliance_issues, data.conclusion, data.handling_suggestion, data.template_id)
    }
    return db.prepare('SELECT * FROM arbitration WHERE case_id = ?').get(caseId)
  },

  getProcessingTemplates: () => {
    return db.prepare('SELECT * FROM processing_templates ORDER BY usage_count DESC').all()
  },

  addProcessingTemplate: (data: any) => {
    const id = uuidv4()
    db.prepare(`
      INSERT INTO processing_templates (id, title, category, content)
      VALUES (?, ?, ?, ?)
    `).run(id, data.title, data.category, data.content)
    return db.prepare('SELECT * FROM processing_templates WHERE id = ?').get(id)
  },

  deleteProcessingTemplate: (id: string) => {
    db.prepare('DELETE FROM processing_templates WHERE id = ?').run(id)
    return true
  },

  updateCaseStatus: (caseId: string, status: string, result?: string) => {
    if (result) {
      db.prepare('UPDATE cases SET status = ?, result = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(status, result, caseId)
    } else {
      db.prepare('UPDATE cases SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(status, caseId)
    }
    return db.prepare('SELECT * FROM cases WHERE id = ?').get(caseId)
  },

  getCaseStatus: (caseId: string) => {
    return db.prepare('SELECT status, result FROM cases WHERE id = ?').get(caseId)
  },
}
