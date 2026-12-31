import { useState, type FormEvent } from 'react'
import type { Expense } from '../api'
import { useData } from '../data'
import { toText } from '../money'

const NEW = 'new' // real categories start with =, so they can never be mixed up with this

type Props = { expense?: Expense; onSaved?: () => void; onCancel?: () => void }

/** Adds an expense, or changes one. */
export default function ExpenseForm({ expense, onSaved, onCancel }: Props) {
  const { categories, save } = useData()
  const [date, setDate] = useState(expense?.date ?? toText(new Date()))
  const [item, setItem] = useState(expense?.item ?? '')
  const [amount, setAmount] = useState(String(expense?.amount ?? ''))
  const [choice, setChoice] = useState(expense ? `=${expense.category}` : categories[0] ? `=${categories[0]}` : NEW)
  const [name, setName] = useState('')
  const [problem, setProblem] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const category = choice === NEW ? name.trim() : choice.slice(1)
    if (!item.trim()) return setProblem('Write what the expense was for.')
    if (!category) return setProblem('Write a name for the new category.')
    if (category.toLowerCase() === 'all') return setProblem('“All” cannot be a category, because it means every category.')
    setProblem('')
    setSaving(true)
    const saved = await save({ date, item: item.trim(), category, amount: Number(amount) }, expense?.id)
    setSaving(false)
    if (!saved) return
    setItem('')
    setAmount('')
    setName('')
    if (choice === NEW) setChoice(`=${category}`)
    onSaved?.()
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
      <label>
        Category
        <select value={choice} onChange={(e) => setChoice(e.target.value)}>
          {choice.startsWith('=') && !categories.includes(choice.slice(1)) && <option value={choice}>{choice.slice(1)}</option>}
          {categories.map((c) => <option key={c} value={`=${c}`}>{c}</option>)}
          <option value={NEW}>New category…</option>
        </select>
      </label>
      {choice === NEW && (
        <label>
          New category name
          <input required maxLength={30} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
      )}
      {problem && <p className="eh-problem eh-wide" role="alert">{problem}</p>}
      <div className="eh-actions eh-wide">
        <button disabled={saving}>{saving ? 'Saving…' : expense ? 'Save changes' : 'Add expense'}</button>
        {onCancel && <button type="button" className="eh-quiet" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  )
}
