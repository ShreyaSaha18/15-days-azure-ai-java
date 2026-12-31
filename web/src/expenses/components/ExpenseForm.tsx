import { useState, type FormEvent } from 'react'
import type { Expense } from '../api'
import { useData } from '../data'
import CategoryField, { problemWith } from './CategoryField'

type Props = { expense: Expense; onClose: () => void }

/** Changes one expense. New ones are added on the Add Expense page. */
export default function ExpenseForm({ expense, onClose }: Props) {
  const { save } = useData()
  const [date, setDate] = useState(expense.date)
  const [item, setItem] = useState(expense.item)
  const [amount, setAmount] = useState(String(expense.amount))
  const [category, setCategory] = useState(expense.category)
  const [problem, setProblem] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const wrong = problemWith({ item, category })
    setProblem(wrong)
    if (wrong) return
    setSaving(true)
    const saved = await save(expense.id, { date, item: item.trim(), category: category.trim(), amount: Number(amount) })
    setSaving(false)
    if (saved) onClose()
  }

  return (
    <form className="eh-form" onSubmit={submit}>
      <label className="eh-wide">
        What was it for?
        <input required maxLength={80} autoComplete="off" value={item} onChange={(e) => setItem(e.target.value)} />
      </label>
      <label>
        Amount in rupees
        <input required type="number" inputMode="numeric" min={1} max={10000000} step={1} value={amount} onChange={(e) => setAmount(e.target.value)} />
      </label>
      <label>
        Date
        <input required type="date" min="2000-01-01" max="2099-12-31" value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      <div className="eh-wide eh-field"><b>Category</b><CategoryField value={category} onChange={setCategory} /></div>
      {problem && <p className="eh-problem eh-wide" role="alert">{problem}</p>}
      <div className="eh-actions eh-wide">
        <button disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
        <button type="button" className="eh-quiet" onClick={onClose}>Cancel</button>
      </div>
    </form>
  )
}
