'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import {
  useRAGKnowledgeBase,
  uploadAndTrainDocument,
  getDocuments,
  deleteDocuments,
  SUPPORTED_FILE_TYPES,
} from '@/lib/ragKnowledgeBase'
import type { RAGDocument } from '@/lib/ragKnowledgeBase'
import {
  Loader2,
  X,
  Send,
  Upload,
  Trash2,
  Search,
  FileText,
  Check,
  AlertCircle,
  Info,
  ChevronDown,
  ChevronUp,
  ExternalLink,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'

// Constants
const AGENT_ID = '698acede6156025eba0d8377'
const RAG_ID = '698acecf2292c459a0d1faa8'

// Theme
const THEME_VARS = {
  '--background': '215 25% 97%',
  '--foreground': '215 25% 10%',
  '--card': '0 0% 100%',
  '--card-foreground': '215 25% 10%',
  '--popover': '0 0% 100%',
  '--popover-foreground': '215 25% 10%',
  '--primary': '217 72% 48%',
  '--primary-foreground': '0 0% 100%',
  '--secondary': '215 20% 92%',
  '--secondary-foreground': '215 25% 20%',
  '--muted': '215 18% 93%',
  '--muted-foreground': '215 12% 45%',
  '--accent': '215 20% 90%',
  '--accent-foreground': '215 25% 15%',
  '--destructive': '0 72% 51%',
  '--destructive-foreground': '0 0% 100%',
  '--border': '215 15% 88%',
  '--input': '215 15% 88%',
  '--ring': '217 72% 48%',
  '--radius': '0.625rem',
} as React.CSSProperties

// TypeScript interfaces
interface AgentResultData {
  analysis_type?: string
  content?: string
  key_points?: string[]
  references?: string[]
  confidence?: string
}

interface AgentResult {
  summary?: string
  data?: AgentResultData
  items?: any[]
}

interface ChatMessage {
  id: string
  role: 'user' | 'agent'
  content: string
  result?: AgentResult
  timestamp: string
  isLoading?: boolean
}

interface StatusMessage {
  type: 'success' | 'error' | 'info'
  text: string
}

// Sample data
const SAMPLE_MESSAGES: ChatMessage[] = [
  {
    id: 'sample-1',
    role: 'user',
    content: 'Can you summarize the key discussion points from the Q4 strategy meeting transcript?',
    timestamp: '10:32 AM',
  },
  {
    id: 'sample-2',
    role: 'agent',
    content: '',
    result: {
      summary: 'The Q4 strategy meeting covered three main areas: revenue targets, product roadmap adjustments, and team restructuring. The leadership team agreed on a 15% growth target and prioritized the mobile-first initiative.',
      data: {
        analysis_type: 'meeting_summary',
        content: 'Comprehensive analysis of the Q4 strategic planning session covering revenue projections, product development priorities, and organizational changes.',
        key_points: [
          'Revenue target set at 15% YoY growth for Q4',
          'Mobile-first initiative prioritized over desktop redesign',
          'New engineering team lead to be hired by end of month',
          'Customer feedback integration process to be streamlined',
          'Budget reallocation approved for marketing expansion',
        ],
        references: ['Q3 Performance Report', 'Product Roadmap v2.4', 'HR Hiring Pipeline'],
        confidence: 'high',
      },
    },
    timestamp: '10:32 AM',
  },
  {
    id: 'sample-3',
    role: 'user',
    content: 'What are the action items mentioned in the transcript?',
    timestamp: '10:35 AM',
  },
  {
    id: 'sample-4',
    role: 'agent',
    content: '',
    result: {
      summary: 'Several action items were identified from the meeting, with clear ownership and deadlines assigned to each task.',
      data: {
        analysis_type: 'action_items',
        content: 'Extracted action items with responsible parties and target completion dates from the meeting transcript.',
        key_points: [
          'Sarah to finalize Q4 budget proposal by Friday',
          'Engineering team to deliver mobile prototype in 3 weeks',
          'Marketing to prepare campaign brief for new product launch',
          'HR to schedule interviews for senior engineering role',
          'Product team to consolidate customer feedback report',
        ],
        references: ['Task Tracker', 'Sprint Planning Board'],
        confidence: 'high',
      },
    },
    timestamp: '10:35 AM',
  },
]

const SAMPLE_DOCUMENTS: RAGDocument[] = [
  { fileName: 'q4-strategy-meeting.txt', fileType: 'txt', status: 'active', uploadedAt: '2026-02-09' },
  { fileName: 'product-review-call.pdf', fileType: 'pdf', status: 'active', uploadedAt: '2026-02-08' },
  { fileName: 'team-standup-notes.txt', fileType: 'txt', status: 'active', uploadedAt: '2026-02-07' },
]

// Helper: generate a simple session ID
function generateSessionId(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789'
  let result = 'session_'
  for (let i = 0; i < 12; i++) {
    result += chars[Math.floor(Math.random() * chars.length)]
  }
  return result
}

// File icon helper
function FileIcon({ type, className }: { type?: string; className?: string }) {
  return <FileText className={className || 'h-4 w-4'} />
}

// Confidence badge color
function getConfidenceColor(confidence?: string): string {
  switch (confidence?.toLowerCase()) {
    case 'high':
      return 'bg-emerald-100 text-emerald-700 border-emerald-200'
    case 'medium':
      return 'bg-amber-100 text-amber-700 border-amber-200'
    case 'low':
      return 'bg-red-100 text-red-700 border-red-200'
    default:
      return 'bg-muted text-muted-foreground border-border'
  }
}

// Agent response renderer
function AgentResponseCard({ result }: { result: AgentResult }) {
  const summary = result?.summary ?? ''
  const data = result?.data
  const analysisType = data?.analysis_type ?? ''
  const content = data?.content ?? ''
  const keyPoints = Array.isArray(data?.key_points) ? data.key_points : []
  const references = Array.isArray(data?.references) ? data.references : []
  const confidence = data?.confidence ?? ''

  return (
    <div className="space-y-3">
      {summary && (
        <p className="text-sm leading-relaxed text-foreground font-medium">{summary}</p>
      )}

      {content && content !== summary && (
        <p className="text-sm leading-relaxed text-muted-foreground">{content}</p>
      )}

      {(analysisType || confidence) && (
        <div className="flex flex-wrap gap-2">
          {analysisType && (
            <Badge variant="secondary" className="text-xs font-medium capitalize">
              {analysisType.replace(/_/g, ' ')}
            </Badge>
          )}
          {confidence && (
            <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${getConfidenceColor(confidence)}`}>
              <Check className="h-3 w-3" />
              {confidence} confidence
            </span>
          )}
        </div>
      )}

      {keyPoints.length > 0 && (
        <div className="rounded-lg bg-muted/50 p-3 space-y-1.5">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Key Points</p>
          <ul className="space-y-1.5">
            {keyPoints.map((point, idx) => (
              <li key={idx} className="flex items-start gap-2 text-sm text-foreground">
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                <span>{String(point)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {references.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">References:</span>
          {references.map((ref, idx) => (
            <Badge key={idx} variant="outline" className="text-xs font-normal">
              <ExternalLink className="h-3 w-3 mr-1" />
              {String(ref)}
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}

// Upload drop zone
function UploadZone({
  onUpload,
  isUploading,
  statusMsg,
}: {
  onUpload: (file: File) => void
  isUploading: boolean
  statusMsg: StatusMessage | null
}) {
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setIsDragging(false)
      const file = e.dataTransfer.files?.[0]
      if (file) onUpload(file)
    },
    [onUpload]
  )

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (file) onUpload(file)
      if (fileInputRef.current) fileInputRef.current.value = ''
    },
    [onUpload]
  )

  return (
    <div className="space-y-2">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`relative flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-5 cursor-pointer transition-all duration-200 ${isDragging ? 'border-primary bg-primary/5 scale-[1.01]' : 'border-border hover:border-primary/50 hover:bg-muted/30'}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.pdf,.docx"
          onChange={handleFileSelect}
          className="hidden"
        />
        {isUploading ? (
          <Loader2 className="h-8 w-8 text-primary animate-spin" />
        ) : (
          <Upload className="h-8 w-8 text-muted-foreground" />
        )}
        <p className="mt-2 text-sm font-medium text-foreground">
          {isUploading ? 'Uploading...' : 'Drop files here or click to browse'}
        </p>
        <p className="text-xs text-muted-foreground mt-1">PDF, TXT, DOCX supported</p>
      </div>
      {statusMsg && (
        <div className={`flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium ${statusMsg.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : statusMsg.type === 'error' ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-blue-50 text-blue-700 border border-blue-200'}`}>
          {statusMsg.type === 'success' ? <Check className="h-3.5 w-3.5" /> : statusMsg.type === 'error' ? <AlertCircle className="h-3.5 w-3.5" /> : <Info className="h-3.5 w-3.5" />}
          {statusMsg.text}
        </div>
      )}
    </div>
  )
}

export default function Home() {
  // State
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [sessionId, setSessionId] = useState('')
  const [sampleDataOn, setSampleDataOn] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [uploadStatus, setUploadStatus] = useState<StatusMessage | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [agentInfoOpen, setAgentInfoOpen] = useState(false)

  // RAG hook
  const {
    documents,
    loading: docsLoading,
    error: docsError,
    fetchDocuments,
    uploadDocument,
    removeDocuments,
  } = useRAGKnowledgeBase()

  const scrollRef = useRef<HTMLDivElement>(null)

  // Generate session ID on mount (client-side only to avoid hydration mismatch)
  useEffect(() => {
    setSessionId(generateSessionId())
  }, [])

  // Fetch docs on mount
  useEffect(() => {
    fetchDocuments(RAG_ID)
  }, [])

  // Scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  // Clear upload status after 5 seconds
  useEffect(() => {
    if (uploadStatus) {
      const timer = setTimeout(() => setUploadStatus(null), 5000)
      return () => clearTimeout(timer)
    }
  }, [uploadStatus])

  const displayMessages = sampleDataOn ? SAMPLE_MESSAGES : messages
  const displayDocs = sampleDataOn ? SAMPLE_DOCUMENTS : (Array.isArray(documents) ? documents : [])

  // Handle file upload
  const handleUpload = useCallback(
    async (file: File) => {
      setIsUploading(true)
      setUploadStatus({ type: 'info', text: `Uploading ${file.name}...` })

      const result = await uploadAndTrainDocument(RAG_ID, file)

      if (result.success) {
        setUploadStatus({ type: 'success', text: `${file.name} uploaded and indexed successfully` })
        await fetchDocuments(RAG_ID)
      } else {
        setUploadStatus({ type: 'error', text: result.error || 'Upload failed' })
      }

      setIsUploading(false)
    },
    [fetchDocuments]
  )

  // Handle delete document
  const handleDeleteDoc = useCallback(
    async (fileName: string) => {
      const result = await deleteDocuments(RAG_ID, [fileName])
      if (result.success) {
        setUploadStatus({ type: 'success', text: `${fileName} removed from knowledge base` })
        await fetchDocuments(RAG_ID)
      } else {
        setUploadStatus({ type: 'error', text: result?.error || 'Failed to delete document' })
      }
    },
    [fetchDocuments]
  )

  // Handle send message
  const handleSend = useCallback(async () => {
    const trimmed = inputValue.trim()
    if (!trimmed || isLoading) return

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }

    const loadingMsg: ChatMessage = {
      id: `agent-loading-${Date.now()}`,
      role: 'agent',
      content: '',
      timestamp: '',
      isLoading: true,
    }

    setMessages((prev) => [...prev, userMsg, loadingMsg])
    setInputValue('')
    setIsLoading(true)
    setActiveAgentId(AGENT_ID)

    try {
      const result = await callAIAgent(trimmed, AGENT_ID, { session_id: sessionId })

      const agentResult: AgentResult = {
        summary: result?.response?.result?.summary,
        data: result?.response?.result?.data,
        items: Array.isArray(result?.response?.result?.items) ? result.response.result.items : [],
      }

      const agentContent = agentResult?.data?.content ?? agentResult?.summary ?? result?.response?.message ?? ''

      const agentMsg: ChatMessage = {
        id: `agent-${Date.now()}`,
        role: 'agent',
        content: agentContent,
        result: agentResult,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      }

      setMessages((prev) => prev.filter((m) => !m.isLoading).concat(agentMsg))
    } catch {
      const errorMsg: ChatMessage = {
        id: `agent-error-${Date.now()}`,
        role: 'agent',
        content: 'Something went wrong. Please try again.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      }
      setMessages((prev) => prev.filter((m) => !m.isLoading).concat(errorMsg))
    } finally {
      setIsLoading(false)
      setActiveAgentId(null)
    }
  }, [inputValue, isLoading, sessionId])

  // Handle enter key
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        handleSend()
      }
    },
    [handleSend]
  )

  // Quick action prefill
  const handleQuickAction = useCallback((query: string) => {
    setInputValue(query)
  }, [])

  return (
    <div style={THEME_VARS} className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Header */}
      <header className="bg-card border-b border-border shadow-sm sticky top-0 z-30">
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center h-10 w-10 rounded-xl bg-primary text-primary-foreground shadow-md shadow-primary/20">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-foreground">Document Reviewer</h1>
              <p className="text-xs text-muted-foreground">Video transcript analysis and review</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground font-medium cursor-pointer">Sample Data</Label>
              <Switch
                id="sample-toggle"
                checked={sampleDataOn}
                onCheckedChange={setSampleDataOn}
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              className="lg:hidden"
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              <FileText className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex-1 flex max-w-screen-2xl mx-auto w-full">
        {/* Sidebar */}
        <aside className={`${sidebarOpen ? 'flex' : 'hidden'} lg:flex flex-col w-full lg:w-80 xl:w-[340px] border-r border-border bg-card shrink-0 transition-all duration-300`}>
          <ScrollArea className="flex-1">
            <div className="p-4 space-y-5">
              {/* Upload Section */}
              <div>
                <h2 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                  <Upload className="h-4 w-4 text-primary" />
                  Upload Transcripts
                </h2>
                <UploadZone
                  onUpload={handleUpload}
                  isUploading={isUploading}
                  statusMsg={uploadStatus}
                />
              </div>

              <Separator />

              {/* Documents List */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <FileText className="h-4 w-4 text-primary" />
                    Documents
                    {displayDocs.length > 0 && (
                      <Badge variant="secondary" className="text-xs px-1.5 py-0">{displayDocs.length}</Badge>
                    )}
                  </h2>
                  {!sampleDataOn && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0"
                      onClick={() => fetchDocuments(RAG_ID)}
                    >
                      <Loader2 className={`h-3.5 w-3.5 ${docsLoading ? 'animate-spin' : ''}`} />
                    </Button>
                  )}
                </div>

                {docsError && !sampleDataOn && (
                  <div className="flex items-center gap-2 text-xs text-red-600 bg-red-50 rounded-md px-3 py-2 border border-red-200 mb-2">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {docsError}
                  </div>
                )}

                {displayDocs.length === 0 ? (
                  <div className="text-center py-6">
                    <FileText className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
                    <p className="text-xs text-muted-foreground">No documents uploaded yet</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Upload a transcript to get started</p>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {displayDocs.map((doc, idx) => (
                      <div
                        key={doc?.fileName ?? idx}
                        className="group flex items-center gap-2.5 rounded-lg px-3 py-2 hover:bg-muted/50 transition-colors duration-150"
                      >
                        <div className="flex items-center justify-center h-8 w-8 rounded-md bg-primary/10 shrink-0">
                          <FileIcon className="h-4 w-4 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">{doc?.fileName ?? 'Unknown'}</p>
                          <p className="text-xs text-muted-foreground">
                            {doc?.fileType?.toUpperCase() ?? 'FILE'}
                            {doc?.status ? ` -- ${doc.status}` : ''}
                          </p>
                        </div>
                        {!sampleDataOn && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
                            onClick={() => handleDeleteDoc(doc?.fileName ?? '')}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <Separator />

              {/* Quick Actions */}
              <div>
                <h2 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                  <Search className="h-4 w-4 text-primary" />
                  Quick Actions
                </h2>
                <div className="space-y-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full justify-start text-xs font-medium h-9 hover:bg-primary/5 hover:border-primary/30 transition-colors"
                    onClick={() => handleQuickAction('Please summarize the uploaded transcript, highlighting the main topics discussed.')}
                  >
                    <FileText className="h-3.5 w-3.5 mr-2 text-primary" />
                    Summarize Transcript
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full justify-start text-xs font-medium h-9 hover:bg-primary/5 hover:border-primary/30 transition-colors"
                    onClick={() => handleQuickAction('What are the key takeaways and insights from the transcript?')}
                  >
                    <Check className="h-3.5 w-3.5 mr-2 text-primary" />
                    Key Takeaways
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full justify-start text-xs font-medium h-9 hover:bg-primary/5 hover:border-primary/30 transition-colors"
                    onClick={() => handleQuickAction('List all action items, decisions, and follow-ups mentioned in the transcript.')}
                  >
                    <AlertCircle className="h-3.5 w-3.5 mr-2 text-primary" />
                    Action Items
                  </Button>
                </div>
              </div>
            </div>
          </ScrollArea>
        </aside>

        {/* Main Content: Chat */}
        <main className="flex-1 flex flex-col min-w-0">
          {/* Chat Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto">
            <div className="max-w-3xl mx-auto px-4 py-6 space-y-4">
              {displayMessages.length === 0 && (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <div className="flex items-center justify-center h-16 w-16 rounded-2xl bg-primary/10 mb-5">
                    <FileText className="h-8 w-8 text-primary" />
                  </div>
                  <h2 className="text-xl font-semibold text-foreground mb-2">Start Reviewing Documents</h2>
                  <p className="text-sm text-muted-foreground max-w-md leading-relaxed">
                    Upload a video transcript using the sidebar, then ask questions to analyze its content.
                    The agent can summarize, extract key points, identify action items, and more.
                  </p>
                  <div className="mt-6 flex flex-wrap gap-2 justify-center">
                    {['Summarize this transcript', 'What are the key points?', 'Find action items'].map((suggestion) => (
                      <button
                        key={suggestion}
                        onClick={() => setInputValue(suggestion)}
                        className="rounded-full border border-border bg-card px-4 py-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors duration-200"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {displayMessages.map((msg) => {
                if (msg.role === 'user') {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[80%]">
                        <div className="bg-primary text-primary-foreground rounded-2xl rounded-br-sm px-4 py-3 shadow-md shadow-primary/10">
                          <p className="text-sm leading-relaxed">{msg.content}</p>
                        </div>
                        <p className="text-[10px] text-muted-foreground mt-1 text-right">{msg.timestamp}</p>
                      </div>
                    </div>
                  )
                }

                // Agent message
                return (
                  <div key={msg.id} className="flex justify-start">
                    <div className="max-w-[85%]">
                      <div className="flex items-center gap-2 mb-1.5">
                        <div className="flex items-center justify-center h-6 w-6 rounded-full bg-primary/10">
                          <FileText className="h-3 w-3 text-primary" />
                        </div>
                        <span className="text-xs font-medium text-muted-foreground">Document Reviewer Agent</span>
                      </div>
                      <div className="bg-card border border-border rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
                        {msg.isLoading ? (
                          <div className="flex items-center gap-3 py-1">
                            <Loader2 className="h-4 w-4 text-primary animate-spin" />
                            <span className="text-sm text-muted-foreground">Analyzing document...</span>
                          </div>
                        ) : msg.result && (msg.result?.summary || msg.result?.data) ? (
                          <AgentResponseCard result={msg.result} />
                        ) : (
                          <p className="text-sm leading-relaxed text-foreground">{msg.content}</p>
                        )}
                      </div>
                      {!msg.isLoading && msg.timestamp && (
                        <p className="text-[10px] text-muted-foreground mt-1">{msg.timestamp}</p>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Input Area */}
          <div className="border-t border-border bg-card/80 backdrop-blur-sm px-4 py-3">
            <div className="max-w-3xl mx-auto">
              <div className="flex items-end gap-2">
                <div className="flex-1 relative">
                  <Textarea
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Ask a question about your documents..."
                    className="min-h-[44px] max-h-[120px] resize-none pr-12 rounded-xl bg-background border-border focus-visible:ring-primary/30 text-sm"
                    rows={1}
                  />
                </div>
                <Button
                  onClick={handleSend}
                  disabled={!inputValue.trim() || isLoading}
                  className="h-11 w-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-md shadow-primary/20 shrink-0 transition-all duration-200 hover:shadow-lg hover:shadow-primary/30"
                  size="icon"
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <p className="text-[10px] text-muted-foreground mt-1.5 text-center">
                Press Enter to send, Shift+Enter for a new line
              </p>
            </div>
          </div>
        </main>
      </div>

      {/* Agent Info Panel */}
      <div className="fixed bottom-4 right-4 z-40">
        <div className="relative">
          <button
            onClick={() => setAgentInfoOpen(!agentInfoOpen)}
            className="flex items-center gap-2 rounded-full bg-card border border-border shadow-lg px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground hover:shadow-xl transition-all duration-200"
          >
            <span className={`h-2 w-2 rounded-full ${activeAgentId ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground/40'}`} />
            Agent Status
            {agentInfoOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
          </button>

          {agentInfoOpen && (
            <Card className="absolute bottom-full right-0 mb-2 w-72 shadow-xl border-border">
              <CardHeader className="py-3 px-4">
                <CardTitle className="text-sm font-semibold">Powering This App</CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-3 pt-0 space-y-3">
                <div className="flex items-start gap-3 rounded-lg bg-muted/40 p-2.5">
                  <div className="flex items-center justify-center h-8 w-8 rounded-md bg-primary/10 shrink-0 mt-0.5">
                    <FileText className="h-4 w-4 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground">Document Reviewer Agent</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5 leading-snug">Analyzes, summarizes, and answers questions about video transcripts</p>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <span className={`h-1.5 w-1.5 rounded-full ${activeAgentId === AGENT_ID ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground/30'}`} />
                      <span className="text-[10px] text-muted-foreground">{activeAgentId === AGENT_ID ? 'Processing...' : 'Ready'}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-lg bg-muted/40 p-2.5">
                  <div className="flex items-center justify-center h-8 w-8 rounded-md bg-primary/10 shrink-0 mt-0.5">
                    <Upload className="h-4 w-4 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground">Video Transcripts KB</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5 leading-snug">Knowledge base for storing and retrieving transcript content</p>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <span className={`h-1.5 w-1.5 rounded-full ${isUploading ? 'bg-amber-500 animate-pulse' : 'bg-muted-foreground/30'}`} />
                      <span className="text-[10px] text-muted-foreground">{isUploading ? 'Uploading...' : 'Connected'}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
