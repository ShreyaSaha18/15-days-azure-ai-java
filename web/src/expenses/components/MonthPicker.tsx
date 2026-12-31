import { ChevronLeft, ChevronRight } from 'lucide-react'
import { monthBefore } from '../money'

const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleDateString('en-GB', { month: 'long' }))
const FIRST = 2000
const LAST = 2099

/** Opens any month, also one without expenses. A month is text such as 2027-01. */
export default function MonthPicker({ value, onChange }: { value: string; onChange: (month: string) => void }) {
  const [year, month] = value.split('-')
  const now = new Date().getFullYear()
  const years = [...new Set([Number(year), ...Array.from({ length: 8 }, (_, i) => now - 5 + i)])].filter((y) => y >= FIRST && y <= LAST).sort()

  return (
    <div className="eh-month" role="group" aria-label="Month">
      <button type="button" className="eh-icon" aria-label="Previous month" disabled={value === `${FIRST}-01`} onClick={() => onChange(monthBefore(value))}><ChevronLeft /></button>
      <select aria-label="Month name" value={month} onChange={(e) => onChange(`${year}-${e.target.value}`)}>
        {MONTHS.map((name, i) => <option key={name} value={String(i + 1).padStart(2, '0')}>{name}</option>)}
      </select>
      <select aria-label="Year" value={year} onChange={(e) => onChange(`${e.target.value}-${month}`)}>
        {years.map((y) => <option key={y}>{y}</option>)}
      </select>
      <button type="button" className="eh-icon" aria-label="Next month" disabled={value === `${LAST}-12`} onClick={() => onChange(monthBefore(value, -1))}><ChevronRight /></button>
    </div>
  )
}
