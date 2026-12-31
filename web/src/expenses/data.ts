import { createContext, useContext } from 'react'
import type { AgentAnswer, Expense, NewExpense } from './api'
import type { Budgets, Settings } from './saved'

export type Asked = { id: number; question: string; outcome?: AgentAnswer; used: Expense[]; error?: string }

/** Everything the pages share. ExpenseHelperPage provides it. */
export type Data = {
  expenses: Expense[]
  categories: string[]
  budgets: Budgets
  setBudgets: (budgets: Budgets) => void
  settings: Settings
  setSettings: (settings: Settings) => void
  showDate: (date: string) => string
  /** Runs a change, reloads the expenses and shows a message. Returns false if it failed. */
  change: (work: () => Promise<unknown>, done: string) => Promise<boolean>
  save: (expense: NewExpense, id?: string) => Promise<boolean>
  edit: (expense: Expense) => void
  remove: (expense: Expense) => void
  asked: Asked[]
  asking: boolean
  ask: (question: string) => void
}

export const DataContext = createContext<Data | null>(null)

export function useData() {
  const data = useContext(DataContext)
  if (!data) throw new Error('useData only works inside ExpenseHelperPage')
  return data
}

/** The address of a page here, such as #expense-helper/transactions?category=Food */
export function linkTo(page: string, filters: Record<string, string> = {}) {
  const query = new URLSearchParams(filters).toString()
  return `#expense-helper${page && `/${page}`}${query && `?${query}`}`
}
