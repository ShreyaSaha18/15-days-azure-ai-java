import { Plus, X } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { addExpenses } from '../api'
import { Card, Empty, PageHead } from '../components/Card'
import CategoryField, { problemWith } from '../components/CategoryField'
import ExpenseTable from '../components/ExpenseTable'
import MonthPicker from '../components/MonthPicker'
import { linkTo, useData } from '../data'
import { count, daysIn, inPeriod, monthName, monthOf, newest, rupees, toText, total } from '../money'

type Row = { key: number; day: string; item: string; category: string; amount: string }

const MOST_ROWS = 50 // Java and Python refuse more than this at once

/** Choose the month once, then write one row for each expense. */
export default function AddExpense({ filters }: { filters: URLSearchParams }) {
  const { expenses, categories, change } = useData()
  const today = toText(new Date())
  const asked = filters.get('month') ?? ''
  const [month, setMonth] = useState(/^20\d\d-(0[1-9]|1[0-2])$/.test(asked) ? asked : monthOf(today))
  const nextKey = useRef(1)
  const [rows, setRows] = useState<Row[]>(() => [emptyRow()])
  const [problem, setProblem] = useState('')
  const [saving, setSaving] = useState(false)

  /** A new row starts with the day and category of the row above it. */
  function emptyRow(above?: Row): Row {
    return { key: nextKey.current++, day: above?.day ?? '', item: '', category: above?.category || (categories[0] ?? ''), amount: '' }
  }

  const write = (key: number, values: Partial<Row>) => setRows(rows.map((r) => (r.key === key ? { ...r, ...values } : r)))
  const isBlank = (r: Row) => !r.item.trim() && !r.amount
  const filled = rows.filter((r) => !isBlank(r))
  const sum = filled.reduce((all, r) => all + (Number(r.amount) || 0), 0)
  const already = inPeriod(expenses, month)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const wrong = filled.length ? (filled.map(problemWith).find(Boolean) ?? '') : 'Write at least one expense.'
    setProblem(wrong)
    if (wrong) return
    // The month and the day together make the date: 2027-01 and 5 become 2027-01-05.
    const ready = filled.map((r) => ({ date: `${month}-${r.day.padStart(2, '0')}`, item: r.item.trim(), category: r.category.trim(), amount: Number(r.amount) }))
    setSaving(true)
    if (await change(() => addExpenses(ready), `Added ${count(ready.length, 'expense')} to ${monthName(month)}`)) {
      setRows([{ ...emptyRow(), category: ready[ready.length - 1].category }])
    }
    setSaving(false)
  }

  return (
    <>
      <PageHead title="Add expenses" note="Choose a month, then write one row for each expense.">
        <MonthPicker value={month} onChange={setMonth} />
      </PageHead>

      <Card>
        <form className="eh-rows" onSubmit={submit}>
          <div className="eh-rows-head" aria-hidden><span>Day</span><span>What was it for?</span><span>Category</span><span>Amount</span></div>
          {rows.map((r, i) => {
            const needed = !isBlank(r) || rows.length === 1 // an extra row left blank is skipped
            const name = `for row ${i + 1}`
            return (
              <div className="eh-row" key={r.key} role="group" aria-label={`Expense ${i + 1}`}>
                <input className="eh-row-day" type="number" inputMode="numeric" required={needed} min={1} max={daysIn(month)} step={1} placeholder="Day" aria-label={`Day ${name}`} value={r.day} onChange={(e) => write(r.key, { day: e.target.value })} />
                <input className="eh-row-item" required={needed} maxLength={80} autoComplete="off" placeholder="Groceries" aria-label={`Item ${name}`} value={r.item} onChange={(e) => write(r.key, { item: e.target.value })} />
                <div className="eh-row-category"><CategoryField label={`Category ${name}`} value={r.category} onChange={(category) => write(r.key, { category })} /></div>
                <span className="eh-money eh-row-amount"><span aria-hidden>₹</span>
                  <input type="number" inputMode="numeric" required={needed} min={1} max={10000000} step={1} placeholder="0" aria-label={`Amount ${name} in rupees`} value={r.amount} onChange={(e) => write(r.key, { amount: e.target.value })} />
                </span>
                <button type="button" className="eh-icon" aria-label={`Remove row ${i + 1}`} title="Remove row" disabled={rows.length === 1} onClick={() => setRows(rows.filter((other) => other.key !== r.key))}><X /></button>
              </div>
            )
          })}
          {problem && <p className="eh-problem" role="alert">{problem}</p>}
          <div className="eh-actions">
            <button type="button" className="eh-quiet" disabled={rows.length >= MOST_ROWS} onClick={() => setRows([...rows, emptyRow(rows[rows.length - 1])])}><Plus aria-hidden />Add another row</button>
            <button disabled={saving}>{saving ? 'Saving…' : filled.length > 1 ? `Save ${filled.length} expenses` : 'Save expense'}</button>
            {sum > 0 && <span className="eh-soft">{rupees(sum)} in these rows</span>}
          </div>
        </form>
      </Card>

      <Card title={monthName(month)} note={already.length ? `${count(already.length, 'expense')}, ${rupees(total(already))}` : undefined} action={already.length > 5 && <a href={linkTo('transactions', { month })}>See all</a>}>
        {already.length ? <ExpenseTable label={`Expenses in ${monthName(month)}`} expenses={newest(already, 5)} actions /> : <Empty>No expenses in {monthName(month)} yet.</Empty>}
      </Card>
    </>
  )
}
