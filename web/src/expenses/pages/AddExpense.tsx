import { Card, PageHead } from '../components/Card'
import ExpenseForm from '../components/ExpenseForm'
import ExpenseTable from '../components/ExpenseTable'
import { linkTo, useData } from '../data'
import { newest } from '../money'

export default function AddExpense() {
  const { expenses } = useData()
  return (
    <>
      <PageHead title="Add an expense" />
      <Card><ExpenseForm /></Card>
      {expenses.length > 0 && (
        <Card title="Latest expenses" action={<a href={linkTo('transactions')}>See all</a>}>
          <ExpenseTable label="Latest expenses" expenses={newest(expenses, 5)} actions />
        </Card>
      )}
    </>
  )
}
