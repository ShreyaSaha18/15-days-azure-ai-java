import { linkTo } from '../data'
import { ALL_TIME, percent, rupees, type CategoryTotal } from '../money'

/** One line for each category, compared with the largest one. Each opens its transactions. */
export default function CategoryBars({ categories, period }: { categories: CategoryTotal[]; period: string }) {
  const most = Math.max(...categories.map((c) => c.total), 1)
  const all = categories.reduce((sum, c) => sum + c.total, 0)
  return (
    <ul className="eh-lines">
      {categories.map((c) => (
        <li key={c.name}>
          <a href={linkTo('transactions', { category: c.name, ...(period !== ALL_TIME && { month: period }) })}>
            <span className="eh-line-name">{c.name}</span>
            <span className="eh-line-value">{rupees(c.total)} <span className="eh-soft">{percent(c.total, all)}%</span></span>
            <span className="eh-track"><span style={{ width: `${(c.total / most) * 100}%` }} /></span>
          </a>
        </li>
      ))}
    </ul>
  )
}
