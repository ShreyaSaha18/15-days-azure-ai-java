import { useState } from 'react'
import BudgetLine from '../components/BudgetLine'
import { Card, Empty, PageHead } from '../components/Card'
import MonthSelect from '../components/MonthSelect'
import { linkTo, useData } from '../data'
import { byCategory, inPeriod, monthName, monthOf, monthsIn, toText } from '../money'

export default function BudgetPlanner() {
  const { expenses, categories, budgets, setBudgets } = useData()
  const [month, setMonth] = useState(monthsIn(expenses)[0] ?? monthOf(toText(new Date())))

  const totals = byCategory(inPeriod(expenses, month))
  const names = [...new Set([...categories, ...Object.keys(budgets)])].sort()
  const set = names.filter((name) => budgets[name]).map((name) => ({ name, budget: budgets[name], spent: totals.find((c) => c.name === name)?.total ?? 0 }))
  const sum = (key: 'budget' | 'spent') => set.reduce((all, b) => all + b[key], 0)

  function change(name: string, text: string) {
    const { [name]: _, ...rest } = budgets
    const amount = Math.min(Math.floor(Number(text)), 10_000_000)
    setBudgets(amount > 0 ? { ...rest, [name]: amount } : rest)
  }

  return (
    <>
      <PageHead title="Budget planner" note="The same budget is used every month.">
        <MonthSelect value={month} onChange={setMonth} allTime={false} />
      </PageHead>
      <div className="eh-grid">
        <Card title="Monthly budgets" note="Changes are saved in this browser as you type.">
          {names.length ? (
            <div className="eh-budget-inputs">
              {names.map((name) => (
                <label key={name}>
                  {name}
                  <span className="eh-money"><span aria-hidden>₹</span>
                    <input type="number" inputMode="numeric" min={0} max={10000000} step={100} placeholder="No budget" aria-label={`${name} budget in rupees`} value={budgets[name] ?? ''} onChange={(e) => change(name, e.target.value)} />
                  </span>
                </label>
              ))}
            </div>
          ) : <Empty action={<a className="eh-button" href={linkTo('add')}>Add expense</a>}>Add an expense first. Its category will appear here.</Empty>}
        </Card>
        <Card title={monthName(month)}>
          {set.length ? (
            <div className="eh-lines">
              <BudgetLine name="All budgets" spent={sum('spent')} budget={sum('budget')} />
              {set.map((b) => <BudgetLine key={b.name} {...b} />)}
            </div>
          ) : <Empty>Write an amount for a category to see how you are doing.</Empty>}
        </Card>
      </div>
    </>
  )
}
