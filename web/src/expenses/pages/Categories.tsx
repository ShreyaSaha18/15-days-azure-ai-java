import { Pencil } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { renameCategory } from '../api'
import { Card, Empty, PageHead } from '../components/Card'
import Dialog from '../components/Dialog'
import { linkTo, useData } from '../data'
import { byCategory, count, percent, rupees, total } from '../money'

export default function Categories() {
  const { expenses } = useData()
  const [renaming, setRenaming] = useState('')
  const all = total(expenses)

  return (
    <>
      <PageHead title="Categories" note="To make a new category, add an expense and choose “New category”.">
        <a className="eh-button" href={linkTo('add')}>Add expense</a>
      </PageHead>
      <Card>
        {expenses.length === 0 && <Empty>You have no categories yet.</Empty>}
        <ul className="eh-categories">
          {byCategory(expenses).map((c) => (
            <li key={c.name}>
              <div>
                <h2>{c.name}</h2>
                <p className="eh-soft">{count(c.count, 'expense')}, {rupees(Math.round(c.total / c.count))} on average</p>
              </div>
              <p className="eh-category-total">{rupees(c.total)}<span className="eh-soft">{percent(c.total, all)}% of everything</span></p>
              <div className="eh-actions">
                <a className="eh-button eh-quiet" href={linkTo('transactions', { category: c.name })} aria-label={`See ${c.name} expenses`}>See expenses</a>
                <button type="button" className="eh-icon" aria-label={`Rename ${c.name}`} title="Rename" onClick={() => setRenaming(c.name)}><Pencil /></button>
              </div>
            </li>
          ))}
        </ul>
      </Card>
      {renaming && <Rename category={renaming} onClose={() => setRenaming('')} />}
    </>
  )
}

function Rename({ category, onClose }: { category: string; onClose: () => void }) {
  const { categories, budgets, setBudgets, change } = useData()
  const [name, setName] = useState(category)
  const [busy, setBusy] = useState(false)

  const wanted = name.trim()
  const joins = categories.find((c) => c !== category && c.toLowerCase() === wanted.toLowerCase())
  const reserved = wanted.toLowerCase() === 'all'

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    const target = joins ?? wanted
    if (await change(() => renameCategory(category, target), `${category} is now ${target}`)) {
      if (budgets[category]) {
        const { [category]: moved, ...rest } = budgets
        setBudgets({ ...rest, [target]: (rest[target] ?? 0) + moved })
      }
      onClose()
    }
    setBusy(false)
  }

  return (
    <Dialog title={`Rename ${category}`} onClose={onClose}>
      <form className="eh-form" onSubmit={submit}>
        <label className="eh-wide">New name<input required maxLength={30} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} /></label>
        {joins && <p className="eh-wide">{joins} already exists, so the two will be joined, along with their budgets. You cannot separate them again automatically.</p>}
        {reserved && <p className="eh-problem eh-wide">“All” cannot be a category, because it means every category.</p>}
        <div className="eh-actions eh-wide">
          <button disabled={busy || !wanted || wanted === category || reserved}>{joins ? 'Join categories' : 'Rename'}</button>
          <button type="button" className="eh-quiet" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Dialog>
  )
}
