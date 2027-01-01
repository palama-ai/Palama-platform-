'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Dispatch, FormEvent, SetStateAction } from 'react'
import { Activity, AlertTriangle, ArrowDownRight, ArrowUpRight, BarChart3, Bot, Download, ListChecks, MessageSquareText, RefreshCw, Search, ShieldAlert, Users, X } from 'lucide-react'

type Daily = { date: string; new_users: number; active_users: number; tasks: number; completed: number; failed: number; cost_usd: number }
type Stage = { stage: string; agent_version: string; calls: number; successes: number; failures: number; success_rate: number | null; average_duration_ms: number | null; p95_duration_ms: number | null; retries: number }
type AgentVersion = { agent_version: string; tasks: number; terminal_tasks: number; completed_tasks: number; failed_tasks: number; success_rate: number | null }
type Model = { model: string; provider: string; requests: number; successes: number; failures: number; failure_rate: number | null; input_tokens: number; output_tokens: number; cached_tokens: number; reasoning_tokens: number; cost_usd: number; estimated_cost_usd: number; actual_cost_usd: number; average_latency_ms: number | null }
type Cohort = { month: string; registered_users: number; d1_eligible: number; d1_retained: number; d1_retention: number | null; d7_eligible: number; d7_retained: number; d7_retention: number | null; d30_eligible: number; d30_retained: number; d30_retention: number | null }
type Report = { summary?: Record<string, number | string | null>; daily?: Daily[]; cohorts?: Cohort[]; stages?: Stage[]; agent_versions?: AgentVersion[]; models?: Model[]; cost_by_plan?: Array<{ plan: string; cost_usd: number; users: number; requests: number }> }
type ApiResponse = { report?: Report; previous?: Report; window?: { from: string; to: string }; error?: string }
type TaskRow = { product_key?: string; task_id: string; user_id: string; session_id?: string | null; agent_version?: string | null; model?: string | null; execution_mode?: string | null; status: string; created_at: string; started_at?: string | null; completed_at?: string | null; duration_ms?: number | null; attributed_cost_usd?: number | string; steps_executed?: number; tool_calls?: number; retry_count?: number; human_intervention?: boolean; error_code?: string | null; error_category?: string | null }
type ToolUse = { tool: string; calls: number }
type TimelineEntry = { created_at: string; event_name: string; stage_name?: string | null; status?: string | null }
type UserRow = { user_id: string; email?: string | null; registered_at: string; subscription_plan: string; subscription_status?: string | null; analytics_excluded: boolean; activation_status: string; last_activity?: string | null; total_tasks: number; successful_tasks: number; failed_tasks: number; success_rate: number | null; average_duration_ms: number | null; total_ai_cost_usd: number; cost_per_task_usd: number | null; most_used_tools: ToolUse[]; feedback_count: number; follow_up_count: number; activity_timeline: TimelineEntry[] }
type ModelUsageRow = { request_id: string; task_id?: string | null; provider: string; model: string; input_tokens: number; output_tokens: number; cached_tokens?: number; reasoning_tokens?: number; latency_ms: number | null; status: string; cost_usd: number; cost_basis: string; created_at: string }
type FeedbackRow = { id: string; product_key?: string; user_id?: string | null; task_id?: string | null; source: string; rating: number | null; category: string; message: string; priority: string; status: string; contacted: boolean; internal_notes?: string; created_at: string; updated_at?: string }
type AlertRecord = { id: string; created_at: string; severity: string; title: string; observed_value: number | null; threshold: number | null; acknowledged_at: string | null }
type AlertSetting = { setting_key: string; title: string; metric: string; operator: string; threshold: number; severity: string; window_minutes: number; cooldown_minutes: number; enabled: boolean }
type PricingRecord = { id: number; provider: string; model: string; input_usd_per_million: number | string; output_usd_per_million: number | string; cached_input_usd_per_million?: number | string | null; effective_from: string; effective_to: string | null; source: string; created_at: string }
type TaskListData = { items: TaskRow[]; total: number; page: number; pageSize: number }
type UserListData = { items: UserRow[]; total: number; page: number; pageSize: number }
type FeedbackListData = { items: FeedbackRow[]; total: number; page: number }
type AlertsData = { alerts: AlertRecord[]; settings: AlertSetting[] }
type PricingData = { prices: PricingRecord[] }
type PanelData = TaskListData | UserListData | FeedbackListData | AlertsData | PricingData
type TaskDetailData = { task: TaskRow; events: Array<{ event_id: string; event_name: string; stage_name: string | null; duration_ms: number | null; status: string | null; tool_name: string | null; properties?: Record<string, unknown>; created_at: string }>; modelUsage: ModelUsageRow[]; feedback: FeedbackRow[] }
type UserDetailData = { user: UserRow; tasks: TaskRow[]; modelUsage: ModelUsageRow[]; feedback: FeedbackRow[] }
type DetailState<T> = T | { loading: true } | { error: string }
type PriceForm = { provider: string; model: string; input: string; output: string; cached: string; effective_from: string }
type TaskFilters = { stage: string; errorCategory: string; model: string; agentVersion: string; minDuration: string; maxDuration: string; minCost: string; maxCost: string; sortBy: string; sortDirection: 'asc' | 'desc' }

const NAV = [
  ['overview', 'Overview', Activity], ['growth', 'Growth & Retention', BarChart3], ['users', 'User Activity', Users],
  ['agent', 'Agent Performance', Bot], ['tasks', 'Task Analytics', ListChecks], ['failures', 'Failures & Diagnostics', ShieldAlert],
  ['economics', 'AI Economics', BarChart3], ['models', 'Model Performance', Bot], ['feedback', 'Feedback', MessageSquareText],
  ['alerts', 'Alerts', AlertTriangle], ['export', 'Data Export', Download],
] as const
type Tab = (typeof NAV)[number][0]

const EMPTY: Report = { summary: {}, daily: [], stages: [], models: [] }
const STATUS_OPTIONS = ['all', 'running', 'complete', 'error', 'cancelled', 'blocked', 'not_verified', 'partial_failure']
const STAGE_OPTIONS = ['understanding', 'planning', 'tool_selection', 'execution', 'browser_interaction', 'recovery', 'verification', 'final_output']
const ERROR_CATEGORY_OPTIONS = ['execution', 'blocked', 'not_verified', 'timeout']

async function readJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: 'no-store', ...init })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data?.error || `Request failed (${response.status})`)
  return data as T
}

function n(value: unknown): number | null {
  const result = Number(value)
  return value === null || value === undefined || !Number.isFinite(result) ? null : result
}
function count(value: unknown) { const valueNumber = n(value); return valueNumber === null ? 'Not enough data' : Math.round(valueNumber).toLocaleString() }
function percent(value: unknown) { const valueNumber = n(value); return valueNumber === null ? 'Not enough data' : `${(valueNumber * 100).toFixed(1)}%` }
function dollars(value: unknown) { const valueNumber = n(value); return valueNumber === null ? 'Not enough data' : `$${valueNumber.toFixed(valueNumber < 1 ? 4 : 2)}` }
function duration(value: unknown) { const valueNumber = n(value); if (valueNumber === null) return 'Not enough data'; return valueNumber >= 60_000 ? `${(valueNumber / 60_000).toFixed(1)} min` : `${(valueNumber / 1000).toFixed(1)} sec` }
function shortId(value: unknown) { const text = String(value || ''); return text.length > 14 ? `${text.slice(0, 8)}…${text.slice(-4)}` : text || '—' }
function dateTime(value: unknown) { const date = new Date(String(value || '')); return Number.isFinite(date.getTime()) ? date.toLocaleString() : '—' }
function change(current: unknown, previous: unknown) {
  const a = n(current); const b = n(previous)
  if (a === null || b === null) return null
  if (b === 0) return a === 0 ? 0 : null
  return (a - b) / Math.abs(b)
}

function Delta({ current, previous, suffix = '' }: { current: unknown; previous: unknown; suffix?: string }) {
  const value = change(current, previous)
  if (value === null) return <span className="pi-delta muted">No prior comparison</span>
  const Icon = value < 0 ? ArrowDownRight : ArrowUpRight
  return <span className={`pi-delta ${value < 0 ? 'down' : 'up'}`}><Icon size={13} /> {Math.abs(value * 100).toFixed(1)}%{suffix}</span>
}

function DailyChart({ rows, field, label, color = '#d4d4d8', format = 'count' }: { rows: Daily[]; field: keyof Daily; label: string; color?: string; format?: 'count' | 'usd' }) {
  const values = rows.map((row) => Number(row[field]) || 0)
  const max = Math.max(1, ...values)
  const points = values.map((value, index) => `${values.length < 2 ? 50 : 8 + (index * 84) / (values.length - 1)},${112 - (value / max) * 96}`).join(' ')
  const total = values.reduce((sum, value) => sum + value, 0)
  if (!rows.length) return <div className="pi-empty-chart">Not enough data for this period</div>
  return <div className="pi-chart-block">
    <div className="pi-chart-top"><span>{label}</span><strong>{format === 'usd' ? dollars(total) : count(total)}</strong></div>
    <svg className="pi-chart" viewBox="0 0 100 120" role="img" aria-label={`${label} trend`} preserveAspectRatio="none">
      <line x1="0" y1="112" x2="100" y2="112" stroke="rgba(255,255,255,.12)" strokeWidth=".7" />
      <line x1="0" y1="64" x2="100" y2="64" stroke="rgba(255,255,255,.07)" strokeWidth=".6" />
      <polyline fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" points={points} />
    </svg>
    <div className="pi-chart-dates"><span>{new Date(rows[0].date).toLocaleDateString()}</span><span>{new Date(rows[rows.length - 1].date).toLocaleDateString()}</span></div>
  </div>
}

function Pill({ value }: { value: string }) {
  const key = value.toLowerCase().replace(/[^a-z_]/g, '')
  return <span className={`pi-pill ${key}`}>{value.replaceAll('_', ' ')}</span>
}

export default function ProductIntelligenceDashboard() {
  const [tab, setTab] = useState<Tab>('overview')
  const [userSort, setUserSort] = useState('newest')
  const [userPage, setUserPage] = useState(0)
  const [days, setDays] = useState(30)
  const [product, setProduct] = useState('palama-cowork')
  const [plan, setPlan] = useState('all')
  const [status, setStatus] = useState('all')
  const [taskFilters, setTaskFilters] = useState<TaskFilters>({ stage: '', errorCategory: '', model: '', agentVersion: '', minDuration: '', maxDuration: '', minCost: '', maxCost: '', sortBy: 'created_at', sortDirection: 'desc' })
  const [report, setReport] = useState<Report>(EMPTY)
  const [previous, setPrevious] = useState<Report>(EMPTY)
  const [panel, setPanel] = useState<PanelData | null>(null)
  const [selectedTask, setSelectedTask] = useState<DetailState<TaskDetailData> | null>(null)
  const [selectedUser, setSelectedUser] = useState<DetailState<UserDetailData> | null>(null)
  const [loadedAnalyticsKey, setLoadedAnalyticsKey] = useState('')
  const [loadedPanelKey, setLoadedPanelKey] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [search, setSearch] = useState('')
  const [feedbackMessage, setFeedbackMessage] = useState('')
  const [feedbackCategory, setFeedbackCategory] = useState('general')
  const [feedbackRating, setFeedbackRating] = useState('')
  const [pricing, setPricing] = useState<PricingRecord[]>([])
  const [priceForm, setPriceForm] = useState<PriceForm>({ provider: '', model: '', input: '', output: '', cached: '', effective_from: new Date().toISOString().slice(0, 16) })
  const [exportKind, setExportKind] = useState('tasks')
  const [exportFormat, setExportFormat] = useState('csv')

  const query = useMemo(() => {
    const params = new URLSearchParams({ days: String(days), product })
    if (plan !== 'all') params.set('plan', plan)
    return params.toString()
  }, [days, product, plan])
  const analyticsKey = `${query}:${refreshKey}`
  const loading = loadedAnalyticsKey !== analyticsKey
  const panelKey = `${tab}:${days}:${product}:${plan}:${status}:${search}:${JSON.stringify(taskFilters)}:${refreshKey}:${userSort}:${userPage}`
  const panelLoading = ['users', 'tasks', 'failures', 'feedback', 'alerts', 'models', 'economics'].includes(tab) && loadedPanelKey !== panelKey
  const refresh = useCallback(() => setRefreshKey((value) => value + 1), [])

  useEffect(() => {
    let active = true
    readJson<ApiResponse>(`/api/admin/product-intelligence/analytics?${query}`)
      .then((data) => { if (active) { setReport(data.report || EMPTY); setPrevious(data.previous || EMPTY); setError('') } })
      .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : 'Analytics unavailable') })
      .finally(() => { if (active) setLoadedAnalyticsKey(analyticsKey) })
    return () => { active = false }
  }, [query, analyticsKey])

  useEffect(() => {
    let active = true
    if (!['users', 'tasks', 'failures', 'feedback', 'alerts', 'models', 'economics'].includes(tab)) return
    const controller = new AbortController()
    let request: Promise<PanelData>
    if (tab === 'feedback') request = readJson<FeedbackListData>('/api/admin/product-intelligence/feedback')
    else if (tab === 'alerts') request = readJson<AlertsData>('/api/admin/product-intelligence/alerts')
    else if (tab === 'models' || tab === 'economics') {
      request = readJson<PricingData>('/api/admin/product-intelligence/pricing')
    } else if (tab === 'users') {
      const userParams = new URLSearchParams({ days: String(days), page_size: '100', product, sort: userSort, page: String(userPage) })
      if (plan !== 'all') userParams.set('plan', plan)
      if (search) userParams.set('search', search)
      request = readJson<UserListData>(`/api/admin/product-intelligence/users?${userParams}`, { signal: controller.signal })
    } else {
      const taskParams = new URLSearchParams({ days: String(days), page_size: '100', product })
      if (plan !== 'all') taskParams.set('plan', plan)
      if (tab === 'failures') taskParams.set('status', 'error')
      if (status !== 'all') taskParams.set('status', status)
      if (taskFilters.stage) taskParams.set('stage', taskFilters.stage)
      if (taskFilters.errorCategory) taskParams.set('error_category', taskFilters.errorCategory)
      if (taskFilters.model.trim()) taskParams.set('model', taskFilters.model.trim())
      if (taskFilters.agentVersion.trim()) taskParams.set('agent_version', taskFilters.agentVersion.trim())
      if (taskFilters.minDuration) taskParams.set('min_duration_ms', taskFilters.minDuration)
      if (taskFilters.maxDuration) taskParams.set('max_duration_ms', taskFilters.maxDuration)
      if (taskFilters.minCost) taskParams.set('min_cost_usd', taskFilters.minCost)
      if (taskFilters.maxCost) taskParams.set('max_cost_usd', taskFilters.maxCost)
      taskParams.set('sort_by', taskFilters.sortBy)
      taskParams.set('sort_direction', taskFilters.sortDirection)
      if (search) taskParams.set('search', search)
      request = readJson<TaskListData>(`/api/admin/product-intelligence/tasks?${taskParams}`)
    }
    request.then((data) => { if (active) { setPanel(data); if ('prices' in data) setPricing(data.prices); setError('') } })
      .catch((reason) => { if (active) { setPanel(null); setError(reason instanceof Error ? reason.message : 'Panel data unavailable') } })
      .finally(() => { if (active) setLoadedPanelKey(panelKey) })
    return () => { active = false; controller.abort() }
  }, [tab, days, product, plan, status, search, taskFilters, refreshKey, panelKey, userSort, userPage])

  const openTask = async (taskId: string) => {
    setSelectedTask({ loading: true })
    try {
      setSelectedTask(await readJson<TaskDetailData>(`/api/admin/product-intelligence/tasks/${encodeURIComponent(taskId)}?product=${product}`))
    } catch (reason) {
      setSelectedTask({ error: reason instanceof Error ? reason.message : 'Task unavailable' })
    }
  }
  const openUser = async (userId: string) => {
    setSelectedUser({ loading: true })
    try { setSelectedUser(await readJson<UserDetailData>(`/api/admin/product-intelligence/users/${encodeURIComponent(userId)}?days=${days}&product=${product}`)) }
    catch (reason) { setSelectedUser({ error: reason instanceof Error ? reason.message : 'User unavailable' }) }
  }
  const toggleUserExclusion = async (userId: string, excluded: boolean) => {
    try {
      await readJson(`/api/admin/product-intelligence/users/${encodeURIComponent(userId)}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ product_key: product, is_internal: excluded, reason: excluded ? 'Marked as internal or test account by admin' : '' }),
      })
      setNotice(excluded ? 'User excluded from product KPIs.' : 'User included in product KPIs.')
      refresh()
      await openUser(userId)
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Analytics exclusion could not be updated') }
  }
  const saveFeedback = async (event: FormEvent) => {
    event.preventDefault()
    try {
      await readJson('/api/admin/product-intelligence/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ source: 'manual', message: feedbackMessage, category: feedbackCategory, rating: feedbackRating || null }) })
      setFeedbackMessage(''); setFeedbackRating(''); setNotice('Feedback entry saved.'); refresh()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Feedback could not be saved') }
  }
  const updateFeedback = async (id: string, values: Record<string, unknown>) => {
    try {
      await readJson('/api/admin/product-intelligence/feedback', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, ...values }) })
      refresh()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Feedback update failed') }
  }
  const evaluateAlerts = async () => {
    try { const result = await readJson<{ created: number }>('/api/admin/product-intelligence/alerts', { method: 'POST' }); setNotice(`${result.created} new alert${result.created === 1 ? '' : 's'} recorded.`); refresh() }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Alert evaluation failed') }
  }
  const updateSetting = async (setting_key: string, values: Record<string, unknown>) => {
    const payload = values.action === 'acknowledge' ? { id: setting_key, ...values } : { setting_key, ...values }
    try { await readJson('/api/admin/product-intelligence/alerts', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }); refresh() }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Alert setting could not be saved') }
  }
  const savePrice = async (event: FormEvent) => {
    event.preventDefault()
    try {
      await readJson('/api/admin/product-intelligence/pricing', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider: priceForm.provider, model: priceForm.model, input_usd_per_million: priceForm.input, output_usd_per_million: priceForm.output, cached_input_usd_per_million: priceForm.cached || null, effective_from: new Date(priceForm.effective_from).toISOString() }) })
      setNotice('Effective dated model price saved.'); setPriceForm((value) => ({ ...value, input: '', output: '' })); refresh()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Model price could not be saved') }
  }
  const exportData = () => {
    const params = new URLSearchParams({ kind: exportKind, format: exportFormat, days: String(days), product })
    if (plan !== 'all') params.set('plan', plan)
    if (status !== 'all') params.set('status', status)
    if (search) params.set('search', search)
    if (exportKind === 'tasks') {
      if (taskFilters.stage) params.set('stage', taskFilters.stage)
      if (taskFilters.errorCategory) params.set('error_category', taskFilters.errorCategory)
      if (taskFilters.model.trim()) params.set('model', taskFilters.model.trim())
      if (taskFilters.agentVersion.trim()) params.set('agent_version', taskFilters.agentVersion.trim())
      if (taskFilters.minDuration) params.set('min_duration_ms', taskFilters.minDuration)
      if (taskFilters.maxDuration) params.set('max_duration_ms', taskFilters.maxDuration)
      if (taskFilters.minCost) params.set('min_cost_usd', taskFilters.minCost)
      if (taskFilters.maxCost) params.set('max_cost_usd', taskFilters.maxCost)
      params.set('sort_by', taskFilters.sortBy)
      params.set('sort_direction', taskFilters.sortDirection)
    }
    const link = document.createElement('a')
    link.href = `/api/admin/product-intelligence/export?${params}`
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  return <div className="pi-content">
    <div className="pi-title-row">
      <div><div className="pi-eyebrow">PRODUCT INTELLIGENCE</div><h1>{NAV.find(([key]) => key === tab)?.[1]}</h1><p>Measured product health for Palama Co-worker. Historical gaps stay visible.</p></div>
      <button className="pi-button secondary" onClick={refresh}><RefreshCw size={14} /> Refresh</button>
    </div>
    <section className="pi-filters" aria-label="Analytics filters" onChange={() => setUserPage(0)}>
      <label>Period<select value={days} onChange={(event) => setDays(Number(event.target.value))}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option><option value={365}>Last 12 months</option></select></label>
      <label>Product<select value={product} onChange={(event) => setProduct(event.target.value)}><option value="palama-cowork">Palama Co-worker</option><option value="palama-browser">Palama Browser</option></select></label>
      <label>Subscription<select value={plan} onChange={(event) => setPlan(event.target.value)}><option value="all">All plans</option><option value="access">Access</option><option value="flow">Flow</option><option value="prime">Prime</option></select></label>
      {['tasks', 'failures', 'users'].includes(tab) && <label className="pi-search"><Search size={14} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Task, user ID or email" /></label>}
      {tab === 'users' && <label>Sort users by
        <select value={userSort} onChange={event => setUserSort(event.target.value)}>
          <option value="newest">Joined · Newest first</option>
          <option value="oldest">Joined · Oldest first</option>
          <option value="az">Email A–Z</option>
          <option value="za">Email Z–A</option>
        </select>
      </label>}
    </section>
    <nav className="pi-tabs" aria-label="Product intelligence sections">
      {NAV.map(([key, label, Icon]) => <button key={key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}><Icon size={14} />{label}</button>)}
    </nav>

    {error && <div className="pi-message error" role="alert">{error}<button onClick={() => setError('')} aria-label="Dismiss error"><X size={14} /></button></div>}
    {notice && <div className="pi-message success">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss message"><X size={14} /></button></div>}
    {loading && <div className="pi-loading"><span className="pi-spinner" /> Loading measured analytics…</div>}

    {!loading && tab === 'overview' && <Overview report={report} previous={previous} />}
    {!loading && tab === 'growth' && <Growth report={report} />}
    {!loading && tab === 'agent' && <StageTable rows={report.stages || []} versions={report.agent_versions || []} summary={report.summary || {}} />}
    {!loading && tab === 'economics' && <Economics report={report} pricing={pricing} />}
    {!loading && tab === 'models' && <Models rows={report.models || []} pricing={pricing} form={priceForm} setForm={setPriceForm} onSave={savePrice} />}
    {!loading && tab === 'users' && <UserExplorer panel={panel as UserListData | null} loading={panelLoading} onOpen={openUser} onPage={setUserPage} />}
    {!loading && ['tasks', 'failures'].includes(tab) && <TaskExplorer tab={tab} panel={panel as TaskListData | null} loading={panelLoading} status={status} onStatusChange={setStatus} filters={taskFilters} onFiltersChange={setTaskFilters} onOpen={openTask} />}
    {!loading && tab === 'feedback' && <FeedbackPanel panel={panel as FeedbackListData | null} loading={panelLoading} message={feedbackMessage} setMessage={setFeedbackMessage} category={feedbackCategory} setCategory={setFeedbackCategory} rating={feedbackRating} setRating={setFeedbackRating} onSave={saveFeedback} onUpdate={updateFeedback} />}
    {!loading && tab === 'alerts' && <AlertsPanel panel={panel as AlertsData | null} loading={panelLoading} onEvaluate={evaluateAlerts} onUpdate={updateSetting} onRefresh={refresh} />}
    {!loading && tab === 'export' && <ExportPanel kind={exportKind} setKind={setExportKind} format={exportFormat} setFormat={setExportFormat} onExport={exportData} />}

    {selectedTask && <TaskModal data={selectedTask} onClose={() => setSelectedTask(null)} />}
    {selectedUser && <UserModal data={selectedUser} onClose={() => setSelectedUser(null)} onOpenTask={openTask} onToggleExclusion={toggleUserExclusion} />}
    <style jsx global>{`
      .pi-content { max-width:1420px; margin:0 auto; padding:34px 30px 70px; }
      .pi-title-row { display:flex; justify-content:space-between; align-items:flex-end; gap:18px; margin-bottom:24px; }
      .pi-eyebrow { color:#92929a; font-size:.66rem; font-weight:700; letter-spacing:.16em; }
      .pi-title-row h1 { font-size:1.65rem; line-height:1.2; margin:8px 0 5px; font-weight:620; letter-spacing:-.035em; }
      .pi-title-row p { color:#85858e; font-size:.86rem; margin:0; }
      .pi-button { display:inline-flex; align-items:center; justify-content:center; gap:8px; min-height:36px; padding:0 13px; border-radius:9px; border:1px solid transparent; font:inherit; font-size:.78rem; font-weight:600; cursor:pointer; }
      .pi-button.primary { background:#f4f4f5; color:#09090b; }
      .pi-button.secondary { background:#111114; border-color:rgba(255,255,255,.12); color:#e4e4e7; }
      .pi-button:disabled { opacity:.5; cursor:wait; }
      .pi-filters { display:flex; flex-wrap:wrap; gap:12px; align-items:end; padding:14px; background:#09090b; border:1px solid rgba(255,255,255,.08); border-radius:13px; margin-bottom:14px; }
      .pi-filters label { color:#86868f; font-size:.69rem; display:flex; flex-direction:column; gap:6px; }
      .pi-filters select,.pi-input,.pi-filters input { height:34px; min-width:138px; padding:0 10px; color:#ededf0; background:#111114; border:1px solid rgba(255,255,255,.12); border-radius:8px; font:inherit; font-size:.76rem; outline:none; }
      .pi-search { position:relative; display:flex!important; align-items:center; flex-direction:row!important; gap:0!important; }
      .pi-search svg { position:absolute; left:10px; color:#71717a; }
      .pi-search input { padding-left:31px; min-width:210px; }
      .pi-tabs { display:flex; overflow-x:auto; gap:5px; padding:4px; margin-bottom:19px; border:1px solid rgba(255,255,255,.08); background:#08080a; border-radius:12px; scrollbar-width:thin; }
      .pi-tabs button { flex:0 0 auto; display:flex; align-items:center; gap:7px; min-height:34px; border:0; padding:0 11px; border-radius:8px; color:#94949d; background:transparent; font:inherit; font-size:.72rem; cursor:pointer; white-space:nowrap; }
      .pi-tabs button.active { color:#09090b; background:#f4f4f5; font-weight:650; }
      .pi-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:12px; }
      .pi-kpi { min-height:115px; padding:16px; border-radius:13px; border:1px solid rgba(255,255,255,.085); background:linear-gradient(145deg,#101013,#09090b); }
      .pi-kpi-label { color:#92929b; font-size:.72rem; display:flex; align-items:center; gap:7px; }
      .pi-info { width:13px; height:13px; display:inline-flex; align-items:center; justify-content:center; border:1px solid #52525b; border-radius:50%; font-size:.58rem; color:#71717a; }
      .pi-kpi-value { font-size:1.42rem; font-weight:640; letter-spacing:-.035em; margin:12px 0 9px; }
      .pi-kpi-foot { color:#73737c; font-size:.68rem; min-height:15px; }
      .pi-delta { display:inline-flex; align-items:center; gap:2px; font-size:.66rem; }
      .pi-delta.up { color:#a3e635; } .pi-delta.down { color:#fca5a5; } .pi-delta.muted { color:#71717a; }
      .pi-panels { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:13px; margin-top:14px; }
      .pi-panel { padding:18px; background:#09090b; border:1px solid rgba(255,255,255,.085); border-radius:13px; min-width:0; }
      .pi-panel h2 { font-size:.9rem; margin:0 0 4px; font-weight:600; }
      .pi-subtitle { color:#74747d; font-size:.69rem; margin:0 0 15px; }
      .pi-chart-block { min-width:0; }
      .pi-chart-top { display:flex; align-items:center; justify-content:space-between; color:#b7b7bf; font-size:.72rem; }
      .pi-chart-top strong { color:#f4f4f5; font-size:.8rem; }
      .pi-chart { width:100%; height:155px; margin:8px 0 0; overflow:visible; }
      .pi-chart-dates { display:flex; justify-content:space-between; color:#62626b; font-size:.62rem; }
      .pi-empty-chart { height:150px; display:grid; place-items:center; color:#777780; font-size:.77rem; }
      .pi-table-wrap { width:100%; overflow:auto; border:1px solid rgba(255,255,255,.08); border-radius:11px; }
      .pi-table { border-collapse:collapse; width:100%; min-width:620px; font-size:.73rem; text-align:left; }
      .pi-table th { color:#777780; background:#0d0d10; font-size:.64rem; text-transform:uppercase; letter-spacing:.06em; font-weight:600; white-space:nowrap; }
      .pi-table th,.pi-table td { padding:11px 12px; border-bottom:1px solid rgba(255,255,255,.055); vertical-align:middle; }
      .pi-table td { color:#d4d4d8; } .pi-table tr:last-child td { border-bottom:0; }
      .pi-table button { color:#ececf0; background:transparent; border:0; padding:0; font:inherit; cursor:pointer; text-decoration:underline; text-decoration-color:#52525b; text-underline-offset:3px; }
      .pi-pill { display:inline-flex; padding:4px 8px; border:1px solid rgba(255,255,255,.1); border-radius:999px; color:#c4c4cc; background:#121215; font-size:.62rem; text-transform:capitalize; white-space:nowrap; }
      .pi-pill.complete,.pi-pill.success,.pi-pill.resolved { color:#bbf7d0; border-color:rgba(34,197,94,.22); background:rgba(34,197,94,.07); }
      .pi-pill.error,.pi-pill.failed,.pi-pill.urgent,.pi-pill.critical { color:#fecaca; border-color:rgba(239,68,68,.24); background:rgba(239,68,68,.08); }
      .pi-pill.running,.pi-pill.in_progress { color:#bfdbfe; border-color:rgba(59,130,246,.2); background:rgba(59,130,246,.07); }
      .pi-pill.high { color:#fed7aa; }
      .pi-muted { color:#777780; font-size:.7rem; }
      .pi-section-head { display:flex; justify-content:space-between; align-items:center; gap:12px; margin-bottom:12px; }
      .pi-task-filters { display:flex; flex-wrap:wrap; gap:8px; margin:12px 0; }
      .pi-task-filters .pi-input { min-width:120px; flex:1 1 135px; }
      .pi-empty { border:1px dashed rgba(255,255,255,.14); border-radius:12px; padding:28px; color:#8b8b94; text-align:center; font-size:.8rem; }
      .pi-loading { min-height:250px; display:flex; align-items:center; justify-content:center; gap:10px; color:#94949d; font-size:.8rem; }
      .pi-spinner { width:15px; height:15px; border:2px solid #3f3f46; border-top-color:#f4f4f5; border-radius:50%; animation:pi-spin .8s linear infinite; }
      @keyframes pi-spin { to { transform:rotate(360deg); } }
      .pi-message { margin:0 0 12px; padding:10px 12px; display:flex; justify-content:space-between; gap:12px; border-radius:9px; font-size:.75rem; }
      .pi-message.error { background:rgba(127,29,29,.22); color:#fecaca; border:1px solid rgba(248,113,113,.2); }
      .pi-message.success { background:rgba(20,83,45,.2); color:#bbf7d0; border:1px solid rgba(74,222,128,.18); }
      .pi-message button { color:inherit; background:none; border:0; cursor:pointer; }
      .pi-form { display:flex; flex-wrap:wrap; gap:9px; align-items:end; }
      .pi-form label { display:flex; flex-direction:column; gap:5px; color:#85858e; font-size:.67rem; }
      .pi-form input,.pi-form select,.pi-form textarea { padding:8px 10px; min-height:34px; border:1px solid rgba(255,255,255,.12); border-radius:8px; background:#111114; color:#ededf0; font:inherit; font-size:.75rem; }
      .pi-form textarea { min-width:min(440px,75vw); min-height:72px; }
      .pi-modal-bg { position:fixed; inset:0; background:rgba(0,0,0,.72); z-index:60; display:flex; justify-content:flex-end; }
      .pi-modal { width:min(700px,100%); height:100%; overflow:auto; padding:24px; background:#09090b; border-left:1px solid rgba(255,255,255,.12); box-shadow:-20px 0 60px #000; }
      .pi-modal-head { display:flex; justify-content:space-between; align-items:center; gap:12px; margin-bottom:20px; }
      .pi-modal-head h2 { margin:0; font-size:1rem; } .pi-modal-head button { background:none; color:#ddd; border:0; cursor:pointer; }
      .pi-modal-actions { display:flex; align-items:center; gap:10px; }
      .pi-detail-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:9px; margin-bottom:18px; }
      .pi-detail { padding:11px; border:1px solid rgba(255,255,255,.08); background:#101013; border-radius:9px; }
      .pi-detail small { display:block; color:#777780; font-size:.62rem; margin-bottom:5px; } .pi-detail strong { font-size:.78rem; font-weight:550; overflow-wrap:anywhere; }
      .pi-alert-setting { display:grid; grid-template-columns:minmax(150px,1fr) 105px 100px 85px; align-items:center; gap:8px; padding:11px 0; border-bottom:1px solid rgba(255,255,255,.06); }
      .pi-alert-setting strong { display:block; font-size:.73rem; } .pi-alert-setting small { color:#777780; font-size:.63rem; }
      @media(max-width:1050px) { .pi-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } .pi-content { padding:25px 18px 50px; } }
      @media(max-width:680px) { .pi-content { padding:22px 13px 40px; } .pi-title-row { align-items:flex-start; } .pi-title-row h1 { font-size:1.35rem; } .pi-panels { grid-template-columns:1fr; } .pi-grid { grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; } .pi-kpi { padding:12px; min-height:100px; } .pi-kpi-value { font-size:1.12rem; } .pi-alert-setting { grid-template-columns:1fr 80px 75px; } .pi-alert-setting .pi-alert-toggle { grid-column:2/4; } }
    `}</style>
  </div>
}

function Overview({ report, previous }: { report: Report; previous: Report }) {
  const s = report.summary || {}; const p = previous.summary || {}
  const cards: Array<{ label: string; key: string; format: 'count' | 'percent' | 'usd' | 'duration'; definition: string }> = [
    { label: 'Registered users', key: 'registered_users', format: 'count', definition: 'All registered Supabase users included by the selected subscription filter.' },
    { label: 'Daily active users', key: 'dau', format: 'count', definition: 'Distinct users with a task in the 24 hours ending at the selected period end.' },
    { label: 'Weekly active users', key: 'wau', format: 'count', definition: 'Distinct users with a task in the seven days ending at the selected period end.' },
    { label: 'Monthly active users', key: 'mau', format: 'count', definition: 'Distinct users with a task in the 30 days ending at the selected period end.' },
    { label: 'New registrations', key: 'new_registrations', format: 'count', definition: 'Supabase users registered in the selected period.' },
    { label: 'Activated users', key: 'activated_users', format: 'count', definition: 'Eligible new users who completed a task within seven days of registration.' },
    { label: 'Activation rate', key: 'activation_rate', format: 'percent', definition: 'Eligible users who completed a task within seven days divided by eligible new users.' },
    { label: 'Tasks', key: 'task_count', format: 'count', definition: 'Tasks created inside the selected period.' },
    { label: 'Completed tasks', key: 'completed_tasks', format: 'count', definition: 'Tasks with an authoritative complete terminal status.' },
    { label: 'Failed tasks', key: 'failed_tasks', format: 'count', definition: 'Tasks with error, blocked, unverified, or partial failure terminal status.' },
    { label: 'Cancelled tasks', key: 'cancelled_tasks', format: 'count', definition: 'Tasks with a cancelled terminal status.' },
    { label: 'Task success rate', key: 'success_rate', format: 'percent', definition: 'Completed terminal tasks divided by all terminal tasks.' },
    { label: 'Task failure rate', key: 'failure_rate', format: 'percent', definition: 'Failed terminal tasks divided by all terminal tasks.' },
    { label: 'Average task duration', key: 'average_duration_ms', format: 'duration', definition: 'Mean duration for terminal instrumented tasks with a duration.' },
    { label: 'Median task duration', key: 'median_duration_ms', format: 'duration', definition: 'Median duration for terminal instrumented tasks.' },
    { label: 'P95 task duration', key: 'p95_duration_ms', format: 'duration', definition: '95th percentile duration for terminal instrumented tasks.' },
    { label: 'D7 retention', key: 'retention_d7', format: 'percent', definition: 'Users active on UTC calendar day seven after registration divided by eligible users.' },
    { label: 'AI cost', key: 'total_ai_cost_usd', format: 'usd', definition: 'Sum of attributed model request costs, with actual and estimated values distinguished.' },
    { label: 'Cost per task', key: 'cost_per_task_usd', format: 'usd', definition: 'Recorded AI cost divided by tasks created in this period.' },
    { label: 'Cost per successful task', key: 'cost_per_successful_task_usd', format: 'usd', definition: 'Recorded AI cost divided by completed tasks in this period.' },
    { label: 'Cost per active user', key: 'cost_per_active_user_usd', format: 'usd', definition: 'Recorded AI cost divided by distinct task-active users in this period.' },
    { label: 'Active subscriptions', key: 'active_subscriptions', format: 'count', definition: 'Subscriptions currently active or trialing at the selected period end.' },
    { label: 'Critical errors', key: 'critical_errors', format: 'count', definition: 'Not enough data: central backend error severity telemetry is not available yet.' },
  ]
  const fmt = (value: unknown, format: string) => format === 'percent' ? percent(value) : format === 'usd' ? dollars(value) : format === 'duration' ? duration(value) : count(value)
  return <>
    <div className="pi-grid">{cards.map((card) => <article key={card.key} className="pi-kpi" title={card.definition}>
      <div className="pi-kpi-label">{card.label}<span className="pi-info" aria-label={card.definition}>i</span></div>
      <div className="pi-kpi-value">{fmt(s[card.key], card.format)}</div>
      <div className="pi-kpi-foot"><Delta current={s[card.key]} previous={p[card.key]} /></div>
    </article>)}</div>
    <div className="pi-panels">
      <section className="pi-panel"><h2>Task activity</h2><p className="pi-subtitle">Tasks created each day during the selected period</p><DailyChart rows={report.daily || []} field="tasks" label="Tasks" color="#e4e4e7" /></section>
      <section className="pi-panel"><h2>AI cost trend</h2><p className="pi-subtitle">Attributed provider costs; estimated rows are labeled in AI Economics</p><DailyChart rows={report.daily || []} field="cost_usd" label="Recorded cost" color="#a1a1aa" format="usd" /></section>
      <section className="pi-panel"><h2>Task outcomes</h2><p className="pi-subtitle">One terminal status per task</p><div className="pi-grid compact">{[
        ['Completed', s.completed_tasks], ['Failed', s.failed_tasks], ['Cancelled', s.cancelled_tasks], ['Success rate', s.success_rate === null ? null : percent(s.success_rate)],
      ].map(([label, value]) => <div className="pi-detail" key={String(label)}><small>{label}</small><strong>{typeof value === 'string' ? value : count(value)}</strong></div>)}</div></section>
      <section className="pi-panel"><h2>AI economics</h2><p className="pi-subtitle">Cost per task uses all instrumented tasks in this period</p><div className="pi-grid compact">{[
        ['Cost per task', dollars(s.cost_per_task_usd)], ['Cost per successful task', dollars(s.cost_per_successful_task_usd)], ['Cost per active user', dollars(s.cost_per_active_user_usd)], ['Active subscriptions', count(s.active_subscriptions)],
      ].map(([label, value]) => <div className="pi-detail" key={String(label)}><small>{label}</small><strong>{value}</strong></div>)}</div></section>
    </div>
  </>
}

function Growth({ report }: { report: Report }) {
  const s = report.summary || {}
  return <>
    <div className="pi-grid">{[
      ['Daily active users', count(s.dau)], ['Weekly active users', count(s.wau)], ['Monthly active users', count(s.mau)],
      ['New registrations', count(s.new_registrations)], ['Activated users', count(s.activated_users)], ['Activation rate', percent(s.activation_rate)],
      ['First-task completion rate', percent(s.activation_rate)], ['Tasks per active user', n(s.tasks_per_active_user)?.toFixed(2) ?? 'Not enough data'],
      ['D1 retention', percent(s.retention_d1)], ['D7 retention', percent(s.retention_d7)], ['D30 retention', percent(s.retention_d30)],
      ['Paid conversion', percent(s.subscription_conversion_rate)], ['Subscription churn', percent(s.subscription_churn_rate)], ['Inactive users (30d)', count(s.inactive_users)],
    ].map(([label, value]) => <div className="pi-kpi" key={label}><div className="pi-kpi-label">{label}</div><div className="pi-kpi-value">{value}</div><div className="pi-kpi-foot">UTC registration and task activity cohorts</div></div>)}</div>
    <div className="pi-panels"><section className="pi-panel"><h2>New registrations</h2><p className="pi-subtitle">Supabase Auth registration dates</p><DailyChart rows={report.daily || []} field="new_users" label="New users" /></section><section className="pi-panel"><h2>Active users</h2><p className="pi-subtitle">Distinct users with at least one task that day</p><DailyChart rows={report.daily || []} field="active_users" label="Active users" /></section></div>
    <div className="pi-panel" style={{ marginTop: 14 }}><h2>Monthly retention cohorts</h2><p className="pi-subtitle">UTC registration month. D1, D7, and D30 use the matching UTC calendar day after registration.</p>
      {!report.cohorts?.length ? <div className="pi-empty">No registered user cohorts in this period.</div> : <div className="pi-table-wrap"><table className="pi-table"><thead><tr><th>Cohort month</th><th>Registered</th><th>D1</th><th>D7</th><th>D30</th></tr></thead><tbody>{report.cohorts.map((row) => <tr key={row.month}><td>{new Date(row.month).toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' })}</td><td>{count(row.registered_users)}</td><td>{percent(row.d1_retention)} <span className="pi-muted">({row.d1_retained}/{row.d1_eligible})</span></td><td>{percent(row.d7_retention)} <span className="pi-muted">({row.d7_retained}/{row.d7_eligible})</span></td><td>{percent(row.d30_retention)} <span className="pi-muted">({row.d30_retained}/{row.d30_eligible})</span></td></tr>)}</tbody></table></div>}
      <div className="pi-muted" style={{ marginTop: 13 }}>Subscription churn stays unavailable because the current subscription table stores current state, not a complete historical entitlement timeline.</div>
      {typeof s.analytics_data_start === 'string' && <div className="pi-muted" style={{ marginTop: 7 }}>Product task analytics coverage starts {dateTime(s.analytics_data_start)}. Earlier activation and retention cohorts are excluded.</div>}
    </div>
  </>
}

function StageTable({ rows, versions, summary }: { rows: Stage[]; versions: AgentVersion[]; summary: Record<string, number | string | null> }) {
  if (!rows.length && !versions.length) return <div className="pi-empty">Not enough stage telemetry yet. New desktop builds will report stage timing after they start sending events.</div>
  return <>
    <div className="pi-grid">{[
      ['Recovery success rate', percent(summary.recovery_success_rate)], ['Retry rate', percent(summary.retry_rate)],
      ['Timeout rate', percent(summary.timeout_rate)], ['Cancellation rate', percent(summary.cancellation_rate)],
      ['Human intervention rate', percent(summary.human_intervention_rate)], ['Tool calls per task', n(summary.tool_calls_per_task)?.toFixed(2) ?? 'Not enough data'],
      ['Steps per task', n(summary.steps_per_task)?.toFixed(2) ?? 'Not enough data'],
    ].map(([label, value]) => <div className="pi-kpi" key={label}><div className="pi-kpi-label">{label}</div><div className="pi-kpi-value">{value}</div><div className="pi-kpi-foot">Selected period</div></div>)}</div>
    <section className="pi-panel"><div className="pi-section-head"><div><h2>Agent stage performance</h2><p className="pi-subtitle">Stage boundaries are inferred from the existing agent event stream. Retry counts are stage-local.</p></div></div>
      {!rows.length ? <div className="pi-empty">No completed stage events for this period.</div> : <div className="pi-table-wrap"><table className="pi-table"><thead><tr><th>Stage</th><th>Agent version</th><th>Calls</th><th>Success rate</th><th>Avg duration</th><th>P95 duration</th><th>Retries</th></tr></thead><tbody>{rows.map((row) => <tr key={`${row.stage}-${row.agent_version}`}><td>{row.stage.replaceAll('_', ' ')}</td><td>{row.agent_version}</td><td>{count(row.calls)}</td><td>{percent(row.success_rate)}</td><td>{duration(row.average_duration_ms)}</td><td>{duration(row.p95_duration_ms)}</td><td>{count(row.retries)}</td></tr>)}</tbody></table></div>}
    </section>
    <section className="pi-panel" style={{ marginTop: 14 }}><h2>Task success by agent version</h2><p className="pi-subtitle">One row per version; success rate uses completed terminal tasks divided by all terminal tasks.</p>
      {!versions.length ? <div className="pi-empty">No versioned task records for this period.</div> : <div className="pi-table-wrap"><table className="pi-table"><thead><tr><th>Agent version</th><th>Tasks</th><th>Terminal</th><th>Completed</th><th>Failed</th><th>Success rate</th></tr></thead><tbody>{versions.map((row) => <tr key={row.agent_version}><td>{row.agent_version}</td><td>{count(row.tasks)}</td><td>{count(row.terminal_tasks)}</td><td>{count(row.completed_tasks)}</td><td>{count(row.failed_tasks)}</td><td>{percent(row.success_rate)}</td></tr>)}</tbody></table></div>}
    </section>
  </>
}

function Economics({ report, pricing }: { report: Report; pricing: PricingRecord[] }) {
  const s = report.summary || {}; const models = report.models || []
  const actual = models.reduce((sum, row) => sum + (Number(row.actual_cost_usd) || 0), 0)
  const estimated = models.reduce((sum, row) => sum + (Number(row.estimated_cost_usd) || 0), 0)
  return <>
    <div className="pi-grid">{[
      ['Total AI expenditure', dollars(s.total_ai_cost_usd)], ['Cost per task', dollars(s.cost_per_task_usd)],
      ['Cost per successful task', dollars(s.cost_per_successful_task_usd)], ['Cost per active user', dollars(s.cost_per_active_user_usd)],
      ['Provider reported', dollars(actual)], ['Estimated', dollars(estimated)],
      ['Input tokens', count(models.reduce((sum, row) => sum + (Number(row.input_tokens) || 0), 0))],
      ['Output tokens', count(models.reduce((sum, row) => sum + (Number(row.output_tokens) || 0), 0))],
      ['Infrastructure cost', 'Not enough data'], ['Gross margin', 'Not enough data'],
    ].map(([label, value]) => <div className="pi-kpi" key={label}><div className="pi-kpi-label">{label}</div><div className="pi-kpi-value">{value}</div><div className="pi-kpi-foot">{label === 'Provider reported' ? 'Reported by upstream provider' : label === 'Estimated' ? 'Pricing registry, catalog, or fixed estimate' : 'Selected period'}</div></div>)}</div>
    <div className="pi-panels"><section className="pi-panel"><h2>Daily expenditure</h2><p className="pi-subtitle">Provider reports are actual. Other cost bases are estimates.</p><DailyChart rows={report.daily || []} field="cost_usd" label="Cost" format="usd" /></section><section className="pi-panel"><h2>Cost by subscription plan</h2><p className="pi-subtitle">Current plan at the selected period end; historical plan changes are not available.</p>{!report.cost_by_plan?.length ? <div className="pi-empty">No model cost records yet.</div> : <div className="pi-table-wrap"><table className="pi-table"><thead><tr><th>Plan</th><th>Cost</th><th>Users</th><th>Requests</th></tr></thead><tbody>{report.cost_by_plan.map((row) => <tr key={row.plan}><td>{row.plan}</td><td>{dollars(row.cost_usd)}</td><td>{count(row.users)}</td><td>{count(row.requests)}</td></tr>)}</tbody></table></div>}</section><section className="pi-panel"><h2>Effective dated price registry</h2><p className="pi-subtitle">{pricing.length ? `${pricing.length} price records configured.` : 'No admin pricing records are configured yet. Open Model Performance to add one.'}</p><div className="pi-muted">When no active registry rate exists, the existing OpenRouter catalog, environment override, and conservative fallback remain labeled as estimates.</div></section></div>
  </>
}

function Models({ rows, pricing, form, setForm, onSave }: { rows: Model[]; pricing: PricingRecord[]; form: PriceForm; setForm: Dispatch<SetStateAction<PriceForm>>; onSave: (event: FormEvent) => void }) {
  return <>
    <section className="pi-panel"><h2>Model performance</h2><p className="pi-subtitle">Request counts, failure rate, token use, latency, and recorded cost by provider/model</p>
      {!rows.length ? <div className="pi-empty">No centralized model usage records in this period.</div> : <div className="pi-table-wrap"><table className="pi-table"><thead><tr><th>Model</th><th>Provider</th><th>Requests</th><th>Failure rate</th><th>Input / output tokens</th><th>Cached / reasoning</th><th>Avg latency</th><th>Actual / estimated cost</th></tr></thead><tbody>{rows.map((row) => <tr key={`${row.provider}-${row.model}`}><td>{row.model}</td><td>{row.provider}</td><td>{count(row.requests)}</td><td>{percent(row.failure_rate)}</td><td>{count(row.input_tokens)} / {count(row.output_tokens)}</td><td>{count(row.cached_tokens)} / {count(row.reasoning_tokens)}</td><td>{duration(row.average_latency_ms)}</td><td>{dollars(row.actual_cost_usd)} / {dollars(row.estimated_cost_usd)}</td></tr>)}</tbody></table></div>}
    </section>
    <section className="pi-panel" style={{ marginTop: 14 }}><h2>Add a model price</h2><p className="pi-subtitle">Rates are USD per one million tokens and apply from the selected UTC date.</p>
      <form className="pi-form" onSubmit={onSave}>
        <label>Provider<input required value={form.provider} onChange={(event) => setForm((v) => ({ ...v, provider: event.target.value }))} placeholder="openrouter" /></label>
        <label>Exact model ID<input required value={form.model} onChange={(event) => setForm((v) => ({ ...v, model: event.target.value }))} placeholder="provider/model-id" /></label>
        <label>Input USD / 1M<input required type="number" min="0" step="0.000001" value={form.input} onChange={(event) => setForm((v) => ({ ...v, input: event.target.value }))} /></label>
        <label>Output USD / 1M<input required type="number" min="0" step="0.000001" value={form.output} onChange={(event) => setForm((v) => ({ ...v, output: event.target.value }))} /></label>
        <label>Cached input USD / 1M<input type="number" min="0" step="0.000001" value={form.cached} onChange={(event) => setForm((v) => ({ ...v, cached: event.target.value }))} placeholder="Optional" /></label>
        <label>Effective from<input required type="datetime-local" value={form.effective_from} onChange={(event) => setForm((v) => ({ ...v, effective_from: event.target.value }))} /></label>
        <button className="pi-button primary" type="submit">Save price</button>
      </form>
      {pricing.length > 0 && <div className="pi-table-wrap" style={{ marginTop: 16 }}><table className="pi-table"><thead><tr><th>Provider / model</th><th>Input / 1M</th><th>Output / 1M</th><th>Cached input / 1M</th><th>Effective from</th><th>Through</th></tr></thead><tbody>{pricing.slice(0, 30).map((row) => <tr key={row.id}><td>{row.provider} / {row.model}</td><td>{dollars(row.input_usd_per_million)}</td><td>{dollars(row.output_usd_per_million)}</td><td>{row.cached_input_usd_per_million === null || row.cached_input_usd_per_million === undefined ? 'Same as input' : dollars(row.cached_input_usd_per_million)}</td><td>{dateTime(row.effective_from)}</td><td>{row.effective_to ? dateTime(row.effective_to) : 'Open'}</td></tr>)}</tbody></table></div>}
    </section>
  </>
}

function TaskExplorer({ tab, panel, loading, status, onStatusChange, filters, onFiltersChange, onOpen }: { tab: string; panel: TaskListData | null; loading: boolean; status: string; onStatusChange: (status: string) => void; filters: TaskFilters; onFiltersChange: Dispatch<SetStateAction<TaskFilters>>; onOpen: (id: string) => void }) {
  const rows = panel?.items || []
  if (loading) return <div className="pi-loading"><span className="pi-spinner" /> Loading records…</div>
  return <section className="pi-panel">
    <div className="pi-section-head"><div><h2>{tab === 'failures' ? 'Failed task diagnostics' : 'Searchable task explorer'}</h2><p className="pi-subtitle">{panel?.total || 0} matching instrumented records. Prompts and tool output are excluded.</p></div>
      <select className="pi-input" aria-label="Task status" value={tab === 'failures' && status === 'all' ? 'error' : status} onChange={(event) => onStatusChange(event.target.value)}>{STATUS_OPTIONS.map((value) => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}</select>
    </div>
    <div className="pi-task-filters" aria-label="Task diagnostic filters">
      <select className="pi-input" aria-label="Failure stage" value={filters.stage} onChange={(event) => onFiltersChange((value) => ({ ...value, stage: event.target.value }))}><option value="">All stages</option>{STAGE_OPTIONS.map((value) => <option key={value}>{value}</option>)}</select>
      <select className="pi-input" aria-label="Error category" value={filters.errorCategory} onChange={(event) => onFiltersChange((value) => ({ ...value, errorCategory: event.target.value }))}><option value="">All error categories</option>{ERROR_CATEGORY_OPTIONS.map((value) => <option key={value}>{value}</option>)}</select>
      <input className="pi-input" aria-label="Model filter" value={filters.model} onChange={(event) => onFiltersChange((value) => ({ ...value, model: event.target.value }))} placeholder="Model" />
      <input className="pi-input" aria-label="Agent version filter" value={filters.agentVersion} onChange={(event) => onFiltersChange((value) => ({ ...value, agentVersion: event.target.value }))} placeholder="Agent version" />
      <input className="pi-input" aria-label="Minimum duration in milliseconds" type="number" min="0" value={filters.minDuration} onChange={(event) => onFiltersChange((value) => ({ ...value, minDuration: event.target.value }))} placeholder="Min ms" />
      <input className="pi-input" aria-label="Maximum duration in milliseconds" type="number" min="0" value={filters.maxDuration} onChange={(event) => onFiltersChange((value) => ({ ...value, maxDuration: event.target.value }))} placeholder="Max ms" />
      <input className="pi-input" aria-label="Minimum cost in USD" type="number" min="0" step="0.000001" value={filters.minCost} onChange={(event) => onFiltersChange((value) => ({ ...value, minCost: event.target.value }))} placeholder="Min cost $" />
      <input className="pi-input" aria-label="Maximum cost in USD" type="number" min="0" step="0.000001" value={filters.maxCost} onChange={(event) => onFiltersChange((value) => ({ ...value, maxCost: event.target.value }))} placeholder="Max cost $" />
      <select className="pi-input" aria-label="Sort tasks by" value={filters.sortBy} onChange={(event) => onFiltersChange((value) => ({ ...value, sortBy: event.target.value }))}><option value="created_at">Sort: created</option><option value="duration_ms">Sort: duration</option><option value="cost">Sort: AI cost</option><option value="task_id">Sort: task ID</option></select>
      <select className="pi-input" aria-label="Task sort direction" value={filters.sortDirection} onChange={(event) => onFiltersChange((value) => ({ ...value, sortDirection: event.target.value as 'asc' | 'desc' }))}><option value="desc">Descending</option><option value="asc">Ascending</option></select>
    </div>
    {!rows.length ? <div className="pi-empty">No task records match these filters.</div> : <div className="pi-table-wrap"><table className="pi-table"><thead><tr><th>Task</th><th>User</th><th>Status</th><th>Model</th><th>Duration</th><th>AI cost</th><th>Steps / tools</th><th>Agent version</th><th>Created</th></tr></thead><tbody>{rows.map((row) => <tr key={row.task_id}><td><button onClick={() => onOpen(row.task_id)}>{shortId(row.task_id)}</button></td><td>{shortId(row.user_id)}</td><td><Pill value={row.status} /></td><td>{row.model || '—'}</td><td>{duration(row.duration_ms)}</td><td>{dollars(row.attributed_cost_usd)}</td><td>{count(row.steps_executed)} / {count(row.tool_calls)}</td><td>{row.agent_version || '—'}</td><td>{dateTime(row.created_at)}</td></tr>)}</tbody></table></div>}
  </section>
}

function UserExplorer({ panel, loading, onOpen, onPage }: { panel: UserListData | null; loading: boolean; onOpen: (id: string) => void; onPage: (page: number) => void }) {
  if (loading) return <div className="pi-loading"><span className="pi-spinner" /> Loading user activity…</div>
  const rows = panel?.items || []
  const pages = panel ? Math.ceil(panel.total / panel.pageSize) : 0
  return <section className="pi-panel"><div className="pi-section-head" style={{flexWrap:'wrap'}}>
    <div><h2>User intelligence</h2><p className="pi-subtitle">{panel?.total ?? '—'} registered accounts · Activity and costs use the selected period.</p></div>
    {panel && (pages > 1 || panel.page > 0) && <nav aria-label="User pages" className="pi-task-filters" style={{alignItems:'center'}}>
      <button className="pi-button secondary" disabled={!panel.page} onClick={() => onPage(Math.max(0, Math.min(panel.page-1, pages-1)))}>Previous</button>
      {panel.page < pages && <span>Page {panel.page + 1} of {pages}</span>}
      <button className="pi-button secondary" disabled={panel.page + 1 >= pages} onClick={() => onPage(panel.page + 1)}>Next</button>
    </nav>}
  </div>
    {!rows.length ? <div className="pi-empty">No user records match these filters.</div> : <div className="pi-table-wrap"><table className="pi-table"><thead><tr><th>User</th><th>Registered</th><th>Plan</th><th>KPI inclusion</th><th>Activation</th><th>Tasks</th><th>Success rate</th><th>Avg duration</th><th>AI cost</th><th>Last activity</th><th>Follow up</th></tr></thead><tbody>{rows.map((row) => <tr key={row.user_id}><td><button onClick={() => onOpen(row.user_id)}>{row.email || shortId(row.user_id)}</button></td><td>{dateTime(row.registered_at)}</td><td>{row.subscription_plan || 'access'}</td><td><Pill value={row.analytics_excluded ? 'excluded_internal' : 'included'} /></td><td><Pill value={row.activation_status || 'not_enough_data'} /></td><td>{count(row.total_tasks)}</td><td>{percent(row.success_rate)}</td><td>{duration(row.average_duration_ms)}</td><td>{dollars(row.total_ai_cost_usd)}</td><td>{dateTime(row.last_activity)}</td><td>{count(row.follow_up_count)}</td></tr>)}</tbody></table></div>}
  </section>
}

function UserModal({ data, onClose, onOpenTask, onToggleExclusion }: { data: DetailState<UserDetailData>; onClose: () => void; onOpenTask: (id: string) => void; onToggleExclusion: (userId: string, excluded: boolean) => Promise<void> }) {
  if ('loading' in data) return <div className="pi-modal-bg"><section className="pi-modal"><div className="pi-modal-head"><h2>User details</h2><button onClick={onClose} aria-label="Close user details"><X size={18} /></button></div><div className="pi-loading"><span className="pi-spinner" /> Loading user…</div></section></div>
  if ('error' in data) return <div className="pi-modal-bg"><section className="pi-modal"><div className="pi-modal-head"><h2>User details</h2><button onClick={onClose} aria-label="Close user details"><X size={18} /></button></div><div className="pi-empty">{data.error}</div></section></div>
  return <div className="pi-modal-bg" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className="pi-modal"><div className="pi-modal-head"><div><h2>User details</h2><p className="pi-subtitle">{data.user.analytics_excluded ? 'Excluded from product KPI aggregates.' : 'Included in product KPI aggregates.'}</p></div><div className="pi-modal-actions"><button className="pi-button secondary" onClick={() => void onToggleExclusion(data.user.user_id, !data.user.analytics_excluded)}>{data.user.analytics_excluded ? 'Include in KPIs' : 'Mark internal / exclude'}</button><button onClick={onClose} aria-label="Close user details"><X size={18} /></button></div></div>
    <div className="pi-detail-grid">{Object.entries({ Email: data.user.email || '—', 'User ID': data.user.user_id, Registered: dateTime(data.user.registered_at), Plan: data.user.subscription_plan, Activation: data.user.activation_status, 'Last activity': dateTime(data.user.last_activity), Tasks: data.user.total_tasks, 'Successful / failed': `${data.user.successful_tasks} / ${data.user.failed_tasks}`, 'Success rate': percent(data.user.success_rate), 'Average duration': duration(data.user.average_duration_ms), 'Total AI cost': dollars(data.user.total_ai_cost_usd), 'Cost per task': dollars(data.user.cost_per_task_usd), 'Follow up count': data.user.follow_up_count }).map(([label, value]) => <div className="pi-detail" key={label}><small>{label}</small><strong>{String(value)}</strong></div>)}</div>
    <h2>Most used tools</h2><p className="pi-subtitle">{(data.user.most_used_tools || []).map((row) => `${row.tool} (${row.calls})`).join(' · ') || 'No tool activity recorded.'}</p>
    <h2 style={{ marginTop: 20 }}>Activity timeline</h2>{!data.user.activity_timeline?.length ? <div className="pi-empty">No timeline records.</div> : <div className="pi-table-wrap"><table className="pi-table"><thead><tr><th>Time</th><th>Event</th><th>Stage</th><th>Status</th></tr></thead><tbody>{data.user.activity_timeline.map((row, index) => <tr key={`${row.created_at}-${index}`}><td>{dateTime(row.created_at)}</td><td>{row.event_name}</td><td>{row.stage_name || '—'}</td><td>{row.status || '—'}</td></tr>)}</tbody></table></div>}
    <h2 style={{ marginTop: 20 }}>Task history</h2>{!data.tasks?.length ? <div className="pi-empty">No tasks recorded for this period.</div> : <div className="pi-table-wrap"><table className="pi-table"><thead><tr><th>Task</th><th>Date</th><th>Status</th><th>Model</th><th>Duration</th><th>Steps / tools</th></tr></thead><tbody>{data.tasks.map((row) => <tr key={row.task_id}><td><button onClick={() => onOpenTask(row.task_id)}>{shortId(row.task_id)}</button></td><td>{dateTime(row.created_at)}</td><td><Pill value={row.status} /></td><td>{row.model || '—'}</td><td>{duration(row.duration_ms)}</td><td>{row.steps_executed} / {row.tool_calls}</td></tr>)}</tbody></table></div>}
    <h2 style={{ marginTop: 20 }}>Feedback history</h2>{!data.feedback?.length ? <div className="pi-empty">No feedback recorded.</div> : <div className="pi-table-wrap"><table className="pi-table"><thead><tr><th>Date</th><th>Category</th><th>Rating</th><th>Message</th><th>Priority / status</th><th>Contact</th></tr></thead><tbody>{data.feedback.map((row) => <tr key={row.id}><td>{dateTime(row.created_at)}</td><td>{row.category}</td><td>{row.rating ?? '—'}</td><td>{row.message}</td><td>{row.priority} / {row.status}</td><td>{row.contacted ? 'Contacted' : 'No'}</td></tr>)}</tbody></table></div>}
  </section></div>
}

function FeedbackPanel({ panel, loading, message, setMessage, category, setCategory, rating, setRating, onSave, onUpdate }: { panel: FeedbackListData | null; loading: boolean; message: string; setMessage: Dispatch<SetStateAction<string>>; category: string; setCategory: Dispatch<SetStateAction<string>>; rating: string; setRating: Dispatch<SetStateAction<string>>; onSave: (event: FormEvent) => void; onUpdate: (id: string, values: Record<string, unknown>) => Promise<void> }) {
  if (loading) return <div className="pi-loading"><span className="pi-spinner" /> Loading feedback…</div>
  return <>
    <section className="pi-panel"><h2>Record feedback</h2><p className="pi-subtitle">Manually record approved beta feedback. WhatsApp messages are not imported.</p><form className="pi-form" onSubmit={onSave}>
      <label>Category<select value={category} onChange={(event) => setCategory(event.target.value)}><option value="general">General</option><option value="bug">Bug report</option><option value="feature_request">Feature request</option><option value="satisfaction">Satisfaction</option></select></label>
      <label>Rating<select value={rating} onChange={(event) => setRating(event.target.value)}><option value="">Not supplied</option><option value="1">1 / 5</option><option value="2">2 / 5</option><option value="3">3 / 5</option><option value="4">4 / 5</option><option value="5">5 / 5</option></select></label>
      <label>Message<textarea required maxLength={4000} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Summarize the feedback you are authorized to retain" /></label>
      <button className="pi-button primary" type="submit">Save feedback</button>
    </form></section>
    <section className="pi-panel" style={{ marginTop: 14 }}><div className="pi-section-head"><div><h2>Feedback queue</h2><p className="pi-subtitle">{panel?.total || 0} entries</p></div></div>
      {!panel?.items?.length ? <div className="pi-empty">No feedback has been recorded.</div> : <div className="pi-table-wrap"><table className="pi-table"><thead><tr><th>Date</th><th>Source</th><th>Category</th><th>Rating</th><th>Message</th><th>Status</th><th>Priority</th><th>Follow up</th><th>Internal note</th></tr></thead><tbody>{panel.items.map((row) => <tr key={row.id}><td>{dateTime(row.created_at)}</td><td>{row.source}</td><td>{row.category}</td><td>{row.rating ?? '—'}</td><td title={row.message}>{String(row.message).slice(0, 100)}</td><td><select className="pi-input" value={row.status} onChange={(event) => onUpdate(row.id, { status: event.target.value })}><option>open</option><option>in_progress</option><option>resolved</option><option>closed</option></select></td><td><select className="pi-input" value={row.priority} onChange={(event) => onUpdate(row.id, { priority: event.target.value })}><option>low</option><option>normal</option><option>high</option><option>urgent</option></select></td><td><button onClick={() => onUpdate(row.id, { contacted: !row.contacted })}>{row.contacted ? 'Contacted' : 'Not contacted'}</button></td><td><input className="pi-input" defaultValue={row.internal_notes} maxLength={4000} placeholder="Add note" onBlur={(event) => { if (event.target.value !== row.internal_notes) onUpdate(row.id, { internal_notes: event.target.value }) }} /></td></tr>)}</tbody></table></div>}
    </section>
  </>
}

function AlertsPanel({ panel, loading, onEvaluate, onUpdate, onRefresh }: { panel: AlertsData | null; loading: boolean; onEvaluate: () => Promise<void>; onUpdate: (key: string, values: Record<string, unknown>) => Promise<void>; onRefresh: () => void }) {
  if (loading) return <div className="pi-loading"><span className="pi-spinner" /> Loading alert settings…</div>
  return <>
    <section className="pi-panel"><div className="pi-section-head"><div><h2>Alert thresholds</h2><p className="pi-subtitle">Initial thresholds are editable values, not permanent business rules.</p></div><button className="pi-button secondary" onClick={onEvaluate}>Evaluate now</button></div>
      {!panel?.settings?.length ? <div className="pi-empty">Apply the Product Intelligence SQL migration to configure alerts.</div> : panel.settings.map((setting) => <div className="pi-alert-setting" key={setting.setting_key}>
        <div><strong>{setting.title}</strong><small>{setting.metric.replaceAll('_', ' ')} · window {setting.window_minutes} min</small></div>
        <select className="pi-input" value={setting.severity} onChange={(event) => onUpdate(setting.setting_key, { severity: event.target.value })}><option>low</option><option>moderate</option><option>high</option><option>critical</option></select>
        <input className="pi-input" aria-label={`${setting.title} threshold`} type="number" step={['failure_rate', 'timeout_rate', 'activation_rate'].includes(setting.metric) ? '0.1' : '0.01'} defaultValue={['failure_rate', 'timeout_rate', 'activation_rate'].includes(setting.metric) ? Number(setting.threshold) * 100 : setting.threshold} onBlur={(event) => { const raw = Number(event.target.value); const value = ['failure_rate', 'timeout_rate', 'activation_rate'].includes(setting.metric) ? raw / 100 : raw; if (Number.isFinite(value) && value !== Number(setting.threshold)) onUpdate(setting.setting_key, { threshold: value }) }} />
        <label className="pi-alert-toggle"><input type="checkbox" checked={setting.enabled} onChange={(event) => onUpdate(setting.setting_key, { enabled: event.target.checked })} /> Enabled</label>
      </div>)}</section>
    <section className="pi-panel" style={{ marginTop: 14 }}><div className="pi-section-head"><div><h2>Alert history</h2><p className="pi-subtitle">Acknowledgements are tracked with the admin account.</p></div><button className="pi-button secondary" onClick={onRefresh}>Refresh</button></div>
      {!panel?.alerts?.length ? <div className="pi-empty">No alerts have been recorded.</div> : <div className="pi-table-wrap"><table className="pi-table"><thead><tr><th>Date</th><th>Severity</th><th>Alert</th><th>Observed</th><th>Threshold</th><th>State</th><th /></tr></thead><tbody>{panel.alerts.map((row) => <tr key={row.id}><td>{dateTime(row.created_at)}</td><td><Pill value={row.severity} /></td><td>{row.title}</td><td>{row.observed_value ?? '—'}</td><td>{row.threshold ?? '—'}</td><td>{row.acknowledged_at ? 'Acknowledged' : 'Open'}</td><td>{!row.acknowledged_at && <button onClick={() => onUpdate(row.id, { action: 'acknowledge' })}>Acknowledge</button>}</td></tr>)}</tbody></table></div>}
    </section>
  </>
}

function ExportPanel({ kind, setKind, format, setFormat, onExport }: { kind: string; setKind: Dispatch<SetStateAction<string>>; format: string; setFormat: Dispatch<SetStateAction<string>>; onExport: () => void }) {
  return <section className="pi-panel"><h2>Export filtered analytics</h2><p className="pi-subtitle">Exports use the selected period and product. Task and model records are limited to 50,000 rows per file.</p>
    <div className="pi-form"><label>Data<select value={kind} onChange={(event) => setKind(event.target.value)}><option value="overview">Overview metrics</option><option value="tasks">Task records</option><option value="model_usage">Model usage</option></select></label><label>Format<select value={format} onChange={(event) => setFormat(event.target.value)}><option value="csv">CSV</option><option value="json">JSON</option></select></label><button className="pi-button primary" onClick={onExport}><Download size={14} /> Download export</button></div>
  </section>
}

function TaskModal({ data, onClose }: { data: DetailState<TaskDetailData>; onClose: () => void }) {
  if ('loading' in data) return <div className="pi-modal-bg"><section className="pi-modal"><div className="pi-modal-head"><h2>Task details</h2><button onClick={onClose} aria-label="Close task details"><X size={18} /></button></div><div className="pi-loading"><span className="pi-spinner" /> Loading task…</div></section></div>
  if ('error' in data) return <div className="pi-modal-bg"><section className="pi-modal"><div className="pi-modal-head"><h2>Task details</h2><button onClick={onClose} aria-label="Close task details"><X size={18} /></button></div><div className="pi-empty">{data.error}</div></section></div>
  return <div className="pi-modal-bg" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className="pi-modal"><div className="pi-modal-head"><h2>Task details</h2><button onClick={onClose} aria-label="Close task details"><X size={18} /></button></div>
    <div className="pi-detail-grid">{Object.entries({ 'Task ID': data.task.task_id, 'User ID': data.task.user_id, 'Session ID': data.task.session_id || '—', Status: data.task.status, Model: data.task.model || '—', 'Agent version': data.task.agent_version || '—', Duration: duration(data.task.duration_ms), 'Steps / tools': `${data.task.steps_executed} / ${data.task.tool_calls}`, Created: dateTime(data.task.created_at), 'Error category': data.task.error_category || '—' }).map(([label, value]) => <div className="pi-detail" key={label}><small>{label}</small><strong>{String(value)}</strong></div>)}</div>
    <h2>Execution timeline</h2>{!data.events?.length ? <div className="pi-empty">No stage events were recorded.</div> : <div className="pi-table-wrap"><table className="pi-table"><thead><tr><th>Time</th><th>Stage / event</th><th>Duration</th><th>Status</th><th>Tool</th></tr></thead><tbody>{data.events.map((event) => <tr key={event.event_id}><td>{dateTime(event.created_at)}</td><td>{event.stage_name || event.event_name}</td><td>{duration(event.duration_ms)}</td><td>{String(event.properties?.stage_status || event.status || '—')}</td><td>{String(event.tool_name || event.properties?.tool_name || '—')}</td></tr>)}</tbody></table></div>}
    <h2 style={{ marginTop: 22 }}>Model usage</h2>{!data.modelUsage?.length ? <div className="pi-empty">No attributed model requests.</div> : <div className="pi-table-wrap"><table className="pi-table"><thead><tr><th>Time</th><th>Model</th><th>Tokens in / out</th><th>Latency</th><th>Cost</th><th>Basis</th></tr></thead><tbody>{data.modelUsage.map((row) => <tr key={row.request_id}><td>{dateTime(row.created_at)}</td><td>{row.model}</td><td>{row.input_tokens} / {row.output_tokens}</td><td>{duration(row.latency_ms)}</td><td>{dollars(row.cost_usd)}</td><td>{row.cost_basis.replaceAll('_', ' ')}</td></tr>)}</tbody></table></div>}
  </section></div>
}
