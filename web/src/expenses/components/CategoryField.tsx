import { List } from 'lucide-react'
import { useState } from 'react'
import { useData } from '../data'

const NEW = 'new' // real categories start with =, so they can never be mixed up with this

/** Choose a category from the list, or write a new one. */
export default function CategoryField({ value, onChange, label = 'Category' }: { value: string; onChange: (category: string) => void; label?: string }) {
  const { categories } = useData()
  const [writing, setWriting] = useState(!value && categories.length === 0)

  if (writing) {
    return (
      <span className="eh-new-category">
        <input required aria-label={label} placeholder="New category" maxLength={30} autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} />
        {categories.length > 0 && (
          <button type="button" className="eh-icon" aria-label="Choose from the list" title="Choose from the list" onClick={() => { setWriting(false); onChange(categories[0]) }}><List /></button>
        )}
      </span>
    )
  }
  return (
    <select aria-label={label} value={`=${value}`} onChange={(e) => (e.target.value === NEW ? (setWriting(true), onChange('')) : onChange(e.target.value.slice(1)))}>
      {!categories.includes(value) && <option value={`=${value}`}>{value}</option>}
      {categories.map((c) => <option key={c} value={`=${c}`}>{c}</option>)}
      <option value={NEW}>New category…</option>
    </select>
  )
}

/** Says what is wrong with an item or category, or nothing if they are fine. */
export function problemWith({ item, category }: { item: string; category: string }) {
  if (!item.trim()) return 'Write what each expense was for.'
  if (!category.trim()) return 'Write a name for the new category.'
  if (category.trim().toLowerCase() === 'all') return '“All” cannot be a category, because it means every category.'
  return ''
}
