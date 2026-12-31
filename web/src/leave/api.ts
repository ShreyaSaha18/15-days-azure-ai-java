export type Status = 'taken' | 'approved'
export type Leave = { start: string; end: string; kind: string; days: number; status: Status }
export type Balance = { kind: string; yearly: number; taken: number; approved: number; left: number }
export type LeaveData = { today: string; balances: Balance[]; leave: Leave[] }

/** What a tool sent back: a balance, parts of the policy, a check of the notice, or an error. */
export type ToolResult = Balance | { parts: string[] } | { start: string; workingDays: number; needed: number; enoughNotice: boolean } | { error: string }

/** One tool the agent used. arguments is the AI's request, exactly as it wrote it. */
export type Step = { tool: string; arguments: string; result: ToolResult }
export type Turn = { question: string; answer: string }
export type AgentAnswer = { answer: string; steps: Step[] }

const OFFLINE = 'Could not get an answer. Check that the Java app and leave-assistant are running, then try again.'

async function send<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`/api/leave${path}`, options).catch(() => null)
  if (!response?.ok) throw new Error(OFFLINE)
  return response.json()
}

export const loadLeave = () => send<LeaveData>('')
/** history is the memory: the AI only knows the earlier turns that we send again. */
export const askAssistant = (question: string, history: Turn[]) =>
  send<AgentAnswer>('/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question, history }) })
