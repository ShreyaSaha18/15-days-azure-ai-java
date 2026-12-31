export type NewExpense = { date: string; item: string; category: string; amount: number }
export type Expense = NewExpense & { id: string }

/** What a tool sent back: a total, one expense, or an error with the categories that exist. */
export type ToolResult =
  | { category: string; total: number; count: number; month?: string }
  | NewExpense
  | { error: string; categories?: string[] }

/** One tool the agent used. arguments is the AI's request, exactly as it wrote it. */
export type Step = { tool: string; arguments: string; result: ToolResult }

export type AgentAnswer = { answer: string; steps: Step[] }

const PROBLEMS: Record<number, string> = {
  400: 'These values were not accepted. Check them and try again.',
  404: 'This expense no longer exists. Refresh the page to see the latest list.',
}
export const OFFLINE = 'Could not reach the expenses. Check that the Java app and expense-helper are running, then try again.'

async function send<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api/expenses${path}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => null)
  if (!response?.ok) throw new Error(PROBLEMS[response?.status ?? 0] ?? OFFLINE)
  return response.json()
}

export const loadExpenses = () => send<Expense[]>('GET', '')
export const addExpenses = (expenses: NewExpense[]) => send<Expense[]>('POST', '', { expenses })
export const clearExpenses = () => send<Expense[]>('DELETE', '')
export const updateExpense = (id: string, expense: NewExpense) => send<Expense>('PUT', `/${id}`, expense)
export const deleteExpense = (id: string) => send<Expense>('DELETE', `/${id}`)
export const renameCategory = (old: string, name: string) => send<Expense[]>('PUT', '/categories', { old, new: name })
export const restoreExample = () => send<Expense[]>('PUT', '/example')
export const askAgent = (question: string) => send<AgentAnswer>('POST', '/ask', { question })
