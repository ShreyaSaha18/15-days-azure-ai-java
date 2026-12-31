import { useState } from 'react'
import BarChart from '../components/BarChart'
import { Card, Empty, PageHead } from '../components/Card'
import CategoryBars from '../components/CategoryBars'
import ExpenseTable from '../components/ExpenseTable'
import MonthSelect from '../components/MonthSelect'
import { linkTo, useData } from '../data'
import { ALL_TIME, byCategory, inPeriod, largest, monthBefore, monthName, monthOf, monthsIn, rupees, toDate, total, toText } from '../money'

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export default function Analytics() {
  const { expenses } = useData()
  const [period, setPeriod] = useState(ALL_TIME)
  const shown = inPeriod(expenses, period)
  const when = period === ALL_TIME ? 'all time' : monthName(period)

  const last = period === ALL_TIME ? (monthsIn(expenses)[0] ?? monthOf(toText(new Date()))) : period
  const months = [5, 4, 3, 2, 1, 0].map((steps) => {
    const month = monthBefore(last, steps)
    return { key: month, label: monthName(month, 'short'), name: monthName(month), value: total(inPeriod(expenses, month)), href: linkTo('transactions', { month }) }
  })
  const weekdays = WEEKDAYS.map((name, i) => ({
    key: name, label: name.slice(0, 3), name, value: total(shown.filter((e) => (toDate(e.date).getDay() + 6) % 7 === i)),
  }))

  return (
    <>
      <PageHead title="Analytics" note={`${rupees(total(shown))} spent, ${when}`}>
        <MonthSelect value={period} onChange={setPeriod} />
      </PageHead>
      <Card title="Month by month" note={`The six months up to ${monthName(last)}`}>
        <BarChart label="Spending in each month" bars={months} />
      </Card>
      {shown.length === 0 ? (
        <Card><Empty action={<a className="eh-button" href={linkTo('add')}>Add expense</a>}>There are no expenses to compare here.</Empty></Card>
      ) : (
        <>
          <div className="eh-grid">
            <Card title="By category"><CategoryBars categories={byCategory(shown)} period={period} /></Card>
            <Card title="By day of the week"><BarChart label="Spending on each day of the week" bars={weekdays} /></Card>
          </div>
          <Card title="Largest expenses"><ExpenseTable label="Largest expenses" expenses={largest(shown, 5)} /></Card>
        </>
      )}
    </>
  )
}
