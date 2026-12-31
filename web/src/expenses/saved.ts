import { useEffect, useState } from 'react'
import { DATE_STYLES, type DateStyle } from './money'

/** Monthly budgets and settings stay in this browser. The expenses are saved by Python. */
export type Budgets = Record<string, number>
export type Settings = { dateStyle: DateStyle; rows: number }

export const ROWS = [5, 10, 25, 50]

/** Like useState, but the browser remembers the value. clean checks what was saved before. */
function useSaved<T>(key: string, clean: (saved: any) => T) {
  const [value, setValue] = useState<T>(() => {
    try {
      return clean(JSON.parse(localStorage.getItem(key) ?? 'null'))
    } catch {
      return clean(null)
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // The browser refuses to save. The value still works until the page is closed.
    }
  }, [key, value])
  return [value, setValue] as const
}

export const useBudgets = () =>
  useSaved<Budgets>('expense-helper-budgets', (saved) =>
    Object.fromEntries(Object.entries(saved ?? {}).filter((entry): entry is [string, number] => Number(entry[1]) > 0)))

export const useSettings = () =>
  useSaved<Settings>('expense-helper-settings', (saved) => ({
    dateStyle: saved?.dateStyle in DATE_STYLES ? saved.dateStyle : 'short',
    rows: ROWS.includes(saved?.rows) ? saved.rows : 10,
  }))
