import { Plus } from 'lucide-react'
import { useState } from 'react'
import BarChart from '../components/BarChart'
import BudgetLine from '../components/BudgetLine'
import { Card, Empty, PageHead } from '../components/Card'
import CategoryBars from '../components/CategoryBars'
import ExpenseTable from '../components/ExpenseTable'
import MonthSelect from '../components/MonthSelect'
import QuestionBox from '../components/QuestionBox'
import { linkTo, useData } from '../data'
import { byCategory, count, daysIn, inPeriod, largest, monthBefore, monthName, monthOf, monthsIn, newest, rupees, toText, total } from '../money'

export default function Dashboard() {
  const { expenses, budgets, showDate, ask } = useData()
  const [month, setMonth] = useState(monthsIn(expenses)[0] ?? monthOf(toText(new Date())))

  const shown = inPeriod(expenses, month)
  const spent = total(shown)
  const before = total(inPeriod(expenses, monthBefore(month)))
  const biggest = largest(shown, 1)[0]
  const categories = byCategory(shown)
  const budgeted = Object.entries(budgets).map(([name, budget]) => ({ name, budget, spent: categories.find((c) => c.name === name)?.total ?? 0 }))

  const days = Array.from({ length: daysIn(month) }, (_, i) => {
    const date = `${month}-${String(i + 1).padStart(2, '0')}`
    return { key: date, label: String(i + 1), name: showDate(date), value: total(shown.filter((e) => e.date === date)), href: linkTo('transactions', { date }) }
  })

  return (
    <>
      <PageHead title="Dashboard">
        <MonthSelect value={month} onChange={setMonth} allTime={false} />
        <a className="eh-button" href={linkTo('add', { month })}><Plus aria-hidden />Add expense</a>
      </PageHead>

      <section className="eh-hero" aria-label={`Spending in ${monthName(month)}`}>
        <div className="eh-hero-facts">
          <p className="eh-hero-total"><span>Spent in {monthName(month)}</span><strong>{rupees(spent)}</strong></p>
          <dl>
            <div><dt>Expenses</dt><dd>{shown.length}</dd></div>
            <div><dt>Biggest</dt><dd>{biggest ? `${biggest.item}, ${rupees(biggest.amount)}` : 'None'}</dd></div>
            <div><dt>{monthName(monthBefore(month))}</dt><dd>{before ? rupees(before) : 'No expenses'}</dd></div>
          </dl>
        </div>
        <BarChart label={`Spending on each day of ${monthName(month)}`} bars={days} every={5} />
      </section>

      <div className="eh-grid">
        <Card title="Where it went">
          {categories.length ? <CategoryBars categories={categories} period={month} /> : <Empty>No expenses in {monthName(month)}.</Empty>}
        </Card>
        <Card title="Budgets" action={budgeted.length > 0 && <a href={linkTo('budget')}>Change budgets</a>}>
          {budgeted.length ? (
            <div className="eh-lines">{budgeted.map((b) => <BudgetLine key={b.name} {...b} />)}</div>
          ) : (
            <Empty action={<a className="eh-button eh-quiet" href={linkTo('budget')}>Set a budget</a>}>Choose how much you want to spend on each category every month.</Empty>
          )}
        </Card>
      </div>

      <Card title="Ask about your spending" note="The AI chooses the tools, and Python runs them.">
        <QuestionBox onAsk={(question) => { ask(question); window.location.hash = linkTo('ask') }} />
      </Card>

      <Card title="Latest expenses" note={`${count(shown.length, 'expense')} in ${monthName(month)}`} action={<a href={linkTo('transactions', { month })}>See all</a>}>
        {shown.length ? <ExpenseTable label="Latest expenses" expenses={newest(shown, 5)} actions /> : <Empty>No expenses in {monthName(month)}.</Empty>}
      </Card>
    </>
  )
}
