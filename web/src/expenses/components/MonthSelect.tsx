import { useData } from '../data'
import { ALL_TIME, monthName, monthsIn } from '../money'

type Props = { value: string; onChange: (month: string) => void; allTime?: boolean }

export default function MonthSelect({ value, onChange, allTime = true }: Props) {
  const months = monthsIn(useData().expenses)
  // Keep the chosen month in the list, even after its last expense is deleted.
  const choices = value === ALL_TIME || months.includes(value) ? months : [value, ...months].sort().reverse()
  return (
    <select aria-label="Month" value={value} onChange={(e) => onChange(e.target.value)}>
      {choices.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
      {allTime && <option value={ALL_TIME}>All time</option>}
    </select>
  )
}
