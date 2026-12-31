import type { Expense } from './api'

const format = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const short = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 2 })

export const rupees = (amount: number) => format.format(amount)
export const shortRupees = (amount: number) => `₹${short.format(amount)}`
export const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0)
export const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

export const DATE_STYLES = {
  short: { name: '23 Dec 2026', show: (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) },
  numbers: { name: '23/12/2026', show: (d: Date) => d.toLocaleDateString('en-GB') },
  weekday: { name: 'Wed, 23 Dec 2026', show: (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) },
}
export type DateStyle = keyof typeof DATE_STYLES

/** Dates are text such as 2026-12-23. Adding a time makes the browser read them as local dates. */
export const toDate = (date: string) => new Date(`${date}T00:00`)
const two = (n: number) => String(n).padStart(2, '0')
export const toText = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`

/** A month is text such as 2026-12. */
export const monthOf = (date: string) => date.slice(0, 7)
export const monthName = (month: string, style: 'long' | 'short' = 'long') =>
  toDate(`${month}-01`).toLocaleDateString('en-GB', style === 'long' ? { month: 'long', year: 'numeric' } : { month: 'short' })
export const daysIn = (month: string) => new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate()
export function monthBefore(month: string, steps = 1) {
  return monthOf(toText(new Date(Number(month.slice(0, 4)), Number(month.slice(5)) - 1 - steps, 1)))
}

export const ALL_TIME = 'all'
export const monthsIn = (expenses: Expense[]) => [...new Set(expenses.map((e) => monthOf(e.date)))].sort().reverse()
export const inPeriod = (expenses: Expense[], period: string) =>
  period === ALL_TIME ? expenses : expenses.filter((e) => monthOf(e.date) === period)

export const total = (expenses: Expense[]) => expenses.reduce((sum, e) => sum + e.amount, 0)

export type CategoryTotal = { name: string; total: number; count: number }

/** The total of every category, largest first. */
export function byCategory(expenses: Expense[]): CategoryTotal[] {
  const totals = new Map<string, CategoryTotal>()
  for (const { category, amount } of expenses) {
    const entry = totals.get(category) ?? { name: category, total: 0, count: 0 }
    entry.total += amount
    entry.count += 1
    totals.set(category, entry)
  }
  return [...totals.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
}

export const largest = (expenses: Expense[], howMany: number) =>
  [...expenses].sort((a, b) => b.amount - a.amount).slice(0, howMany)
export const newest = (expenses: Expense[], howMany: number) =>
  [...expenses].sort((a, b) => b.date.localeCompare(a.date)).slice(0, howMany)

/** Saves the expenses as a CSV file, which opens in Excel. */
export function downloadCsv(expenses: Expense[]) {
  const cell = (value: string | number) => {
    const text = typeof value === 'string' && /^[=+\-@\t]/.test(value) ? `'${value}` : String(value) // Excel would run it as a formula
    return `"${text.replaceAll('"', '""')}"`
  }
  const rows = expenses.map((e) => [e.date, e.item, e.category, e.amount].map(cell).join(','))
  const url = URL.createObjectURL(new Blob([`\uFEFF${['date,item,category,amount', ...rows].join('\r\n')}`], { type: 'text/csv' }))
  const link = Object.assign(document.createElement('a'), { href: url, download: 'expenses.csv' })
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
