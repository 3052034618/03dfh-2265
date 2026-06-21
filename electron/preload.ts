import { contextBridge, ipcRenderer } from 'electron'

const dbChannels = [
  'db:getCases',
  'db:createCase',
  'db:updateCase',
  'db:deleteCase',
  'db:getCaseById',
  'db:searchRecordings',
  'db:getRecordings',
  'db:addRecording',
  'db:deleteRecording',
  'db:getTimelineNodes',
  'db:addTimelineNode',
  'db:updateTimelineNode',
  'db:deleteTimelineNode',
  'db:getNodeComments',
  'db:addNodeComment',
  'db:deleteNodeComment',
  'db:getEvidences',
  'db:addEvidence',
  'db:deleteEvidence',
  'db:getComplianceRules',
  'db:addComplianceRule',
  'db:updateComplianceRule',
  'db:deleteComplianceRule',
  'db:checkCompliance',
  'db:getArbitration',
  'db:saveArbitration',
  'db:getProcessingTemplates',
  'db:addProcessingTemplate',
  'db:deleteProcessingTemplate',
  'db:updateCaseStatus',
  'db:getCaseStatus',
] as const

const api: Record<string, any> = {
  openFile: (options: any) => ipcRenderer.invoke('dialog:openFile', options),
}

dbChannels.forEach((channel) => {
  const key = channel.replace('db:', '')
  api[key] = (...args: any[]) => ipcRenderer.invoke(channel, ...args)
})

contextBridge.exposeInMainWorld('electronAPI', api)
