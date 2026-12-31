import { ArrowDown, ArrowUp, ArrowUpDown, Pencil, Trash2 } from 'lucide-react'
import type { Expense } from '../api'
import { useData } from '../data'
import { rupees } from '../money'

export type SortKey = 'date' | 'item' | 'category' | 'amount'
export type Sort = { key: SortKey; up: boolean }

const COLUMNS: { key: SortKey; name: string }[] = [
  { key: 'date', name: 'Date' },
  { key: 'item', name: 'Item' },
  { key: 'category', name: 'Category' },
  { key: 'amount', name: 'Amount' },
]

type Props = { label: string; expenses: Expense[]; sort?: Sort; onSort?: (key: SortKey) => void; actions?: boolean }

/** On a phone, each row becomes a small block. */
export default function ExpenseTable({ label, expenses, sort, onSort, actions = false }: Props) {
  const { showDate, edit, remove } = useData()

  return (
    <table className="eh-table" aria-label={label}>
      <thead>
        <tr>
          {COLUMNS.map(({ key, name }) => {
            const active = sort?.key === key
            const Arrow = !active ? ArrowUpDown : sort.up ? ArrowUp : ArrowDown
            return (
              <th key={key} className={`eh-${key}`} aria-sort={active ? (sort.up ? 'ascending' : 'descending') : undefined}>
                {onSort ? <button type="button" onClick={() => onSort(key)}>{name}<Arrow aria-hidden /></button> : name}
              </th>
            )
          })}
          {actions && <th className="eh-row-actions"><span className="eh-hidden">Actions</span></th>}
        </tr>
      </thead>
      <tbody>
        {expenses.map((e) => (
          <tr key={e.id}>
            <td className="eh-date">{showDate(e.date)}</td>
            <td className="eh-item">{e.item}</td>
            <td className="eh-category"><span className="eh-tag">{e.category}</span></td>
            <td className="eh-amount">{rupees(e.amount)}</td>
            {actions && (
              <td className="eh-row-actions">
                <button type="button" className="eh-icon" aria-label={`Edit ${e.item}`} title="Edit" onClick={() => edit(e)}><Pencil /></button>
                <button type="button" className="eh-icon eh-icon-danger" aria-label={`Delete ${e.item}`} title="Delete" onClick={() => remove(e)}><Trash2 /></button>
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
