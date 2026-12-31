import { CircleCheck, TriangleAlert } from 'lucide-react'
import { percent, rupees } from '../money'

/** How much of a budget is used. The words and icon say it too, not only the colour. */
export default function BudgetLine({ name, spent, budget }: { name: string; spent: number; budget: number }) {
  const used = percent(spent, budget)
  const over = spent > budget
  const state = over ? 'over' : used >= 80 ? 'near' : 'fine'
  return (
    <div className={`eh-budget eh-${state}`}>
      <span className="eh-line-name">{name}</span>
      <span className="eh-line-value">{rupees(spent)} <span className="eh-soft">of {rupees(budget)}</span></span>
      <span className="eh-track"><span style={{ width: `${Math.min(used, 100)}%` }} /></span>
      <span className="eh-state">
        {state === 'fine' ? <CircleCheck aria-hidden /> : <TriangleAlert aria-hidden />}
        {over ? `${rupees(spent - budget)} over budget` : `${rupees(budget - spent)} left`}
      </span>
    </div>
  )
}
