import { ChevronLeft, ChevronRight, Download, Plus, Search, X } from 'lucide-react'
import { useState } from 'react'
import { Card, Empty, PageHead } from '../components/Card'
import ExpenseTable, { type Sort, type SortKey } from '../components/ExpenseTable'
import MonthSelect from '../components/MonthSelect'
import { linkTo, useData } from '../data'
import { ALL_TIME, count, downloadCsv, inPeriod, rupees, total } from '../money'
import { ROWS } from '../saved'

/** filters come from the address, so a chart can open this page with a category, month or day chosen. */
export default function Transactions({ filters }: { filters: URLSearchParams }) {
  const { expenses, categories, settings, setSettings, showDate } = useData()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState(filters.get('category') ?? '')
  const [month, setMonth] = useState(filters.get('month') ?? ALL_TIME)
  const [day, setDay] = useState(filters.get('date') ?? '')
  const [sort, setSort] = useState<Sort>({ key: 'date', up: false })
  const [page, setPage] = useState(1)

  const words = search.trim().toLowerCase()
  const found = inPeriod(expenses, month)
    .filter((e) => (!category || e.category === category) && (!day || e.date === day))
    .filter((e) => `${e.item} ${e.category} ${e.amount}`.toLowerCase().includes(words))
    .sort((a, b) => {
      const order = sort.key === 'amount' ? a.amount - b.amount : a[sort.key].localeCompare(b[sort.key])
      return sort.up ? order : -order
    })

  const pages = Math.max(1, Math.ceil(found.length / settings.rows))
  const open = Math.min(page, pages) // deleting the last row of a page moves back one page
  const start = (open - 1) * settings.rows
  const filtered = Boolean(words || category || day || month !== ALL_TIME)

  /** Every filter goes back to page 1. */
  const first = <T,>(set: (value: T) => void) => (value: T) => { set(value); setPage(1) }

  function clear() {
    setSearch('')
    setCategory('')
    setMonth(ALL_TIME)
    setDay('')
    setPage(1)
  }

  function sortBy(key: SortKey) {
    setSort({ key, up: sort.key === key ? !sort.up : key === 'item' || key === 'category' })
    setPage(1)
  }

  return (
    <>
      <PageHead title="Transactions" note={`${count(found.length, 'expense')}, ${rupees(total(found))} in total`}>
        <button type="button" className="eh-quiet" disabled={!found.length} onClick={() => downloadCsv(found)}><Download aria-hidden />Download CSV</button>
        <a className="eh-button" href={linkTo('add')}><Plus aria-hidden />Add expense</a>
      </PageHead>

      <Card>
        <div className="eh-filters">
          <label className="eh-search">
            <Search aria-hidden />
            <input type="search" aria-label="Search" placeholder="Search item, category or amount" value={search} onChange={(e) => first(setSearch)(e.target.value)} />
          </label>
          <select aria-label="Category" value={category} onChange={(e) => first(setCategory)(e.target.value)}>
            <option value="">All categories</option>
            {category && !categories.includes(category) && <option>{category}</option>}
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          <MonthSelect value={month} onChange={first(setMonth)} />
          {day && <button type="button" className="eh-chip" onClick={() => first(setDay)('')} aria-label={`Remove the filter ${showDate(day)}`}>{showDate(day)}<X aria-hidden /></button>}
          {filtered && <button type="button" className="eh-link" onClick={clear}>Clear filters</button>}
        </div>

        {found.length ? (
          <ExpenseTable label="Transactions" expenses={found.slice(start, start + settings.rows)} sort={sort} onSort={sortBy} actions />
        ) : filtered ? (
          <Empty action={<button type="button" className="eh-quiet" onClick={clear}>Clear filters</button>}>No expenses match these filters.</Empty>
        ) : (
          <Empty action={<a className="eh-button" href={linkTo('add')}>Add expense</a>}>You have no expenses yet.</Empty>
        )}

        {found.length > 0 && (
          <div className="eh-pages">
            <label>
              Rows
              <select value={settings.rows} onChange={(e) => { setSettings({ ...settings, rows: Number(e.target.value) }); setPage(1) }}>
                {ROWS.map((n) => <option key={n}>{n}</option>)}
              </select>
            </label>
            <span aria-live="polite">{start + 1} to {Math.min(start + settings.rows, found.length)} of {found.length}</span>
            <div className="eh-actions">
              <button type="button" className="eh-icon" aria-label="Previous page" disabled={open === 1} onClick={() => setPage(open - 1)}><ChevronLeft /></button>
              <button type="button" className="eh-icon" aria-label="Next page" disabled={open === pages} onClick={() => setPage(open + 1)}><ChevronRight /></button>
            </div>
          </div>
        )}
      </Card>
    </>
  )
}
