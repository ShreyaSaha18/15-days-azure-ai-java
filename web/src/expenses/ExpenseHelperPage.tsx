import '@fontsource-variable/figtree'
import { CircleCheck, Menu as MenuIcon, TriangleAlert, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { askAgent, deleteExpense, loadExpenses, updateExpense, type AgentAnswer, type Expense, type Step } from './api'
import Confirm from './components/Confirm'
import Dialog from './components/Dialog'
import ExpenseForm from './components/ExpenseForm'
import { Brand, LINKS, Menu } from './components/Sidebar'
import { DataContext, type Asked, type Data } from './data'
import './expenses.css'
import { DATE_STYLES, monthOf, rupees, toDate } from './money'
import AddExpense from './pages/AddExpense'
import Analytics from './pages/Analytics'
import AskAi from './pages/AskAi'
import BudgetPlanner from './pages/BudgetPlanner'
import Categories from './pages/Categories'
import Dashboard from './pages/Dashboard'
import SettingsPage from './pages/SettingsPage'
import Transactions from './pages/Transactions'
import { useBudgets, useSettings } from './saved'

type Message = { text: string; bad?: boolean }

/** The frame around every page: the sidebar, the shared data, the windows and the messages. */
export default function ExpenseHelperPage({ link = '' }: { link?: string }) {
  // The link looks like #expense-helper/transactions?category=Food
  const [path, query = ''] = link.split('?')
  const wanted = path.split('/')[1] ?? ''
  const page = LINKS.some((l) => l.page === wanted) ? wanted : ''

  const [expenses, setExpenses] = useState<Expense[] | null>(null)
  const [problem, setProblem] = useState('')
  const [message, setMessage] = useState<Message | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [editing, setEditing] = useState<Expense | null>(null)
  const [removing, setRemoving] = useState<Expense | null>(null)
  const [asked, setAsked] = useState<Asked[]>([])
  const [budgets, setBudgets] = useBudgets()
  const [settings, setSettings] = useSettings()
  const main = useRef<HTMLElement>(null)

  const load = useCallback(async () => {
    setProblem('')
    try {
      setExpenses(await loadExpenses())
    } catch (error) {
      setProblem((error as Error).message)
    }
  }, [])

  useEffect(() => { load() }, [load])
  useEffect(() => { main.current?.scrollTo(0, 0); window.scrollTo(0, 0) }, [link])
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(null), message.bad ? 8000 : 4000)
    return () => clearTimeout(timer)
  }, [message])

  const categories = useMemo(() => [...new Set((expenses ?? []).map((e) => e.category))].sort(), [expenses])

  const change: Data['change'] = async (work, done) => {
    try {
      await work()
      setExpenses(await loadExpenses())
      setMessage({ text: done })
      return true
    } catch (error) {
      setMessage({ text: (error as Error).message, bad: true })
      return false
    }
  }

  const asking = asked.some((a) => !a.outcome && !a.error)

  async function ask(question: string) {
    if (asking) return
    const id = Date.now()
    const update = (values: Partial<Asked>) => setAsked((all) => all.map((a) => (a.id === id ? { ...a, ...values } : a)))
    setAsked((all) => [{ id, question, used: [] }, ...all])
    try {
      const outcome = await askAgent(question)
      update({ outcome, used: usedBy(outcome, expenses ?? []) })
    } catch {
      update({ error: 'Could not get an answer. Check that the Java app and expense-helper are running, then try again.' })
    }
  }

  const data: Data = {
    expenses: expenses ?? [], categories, budgets, setBudgets, settings, setSettings, change, asked, asking, ask,
    showDate: (date) => DATE_STYLES[settings.dateStyle].show(toDate(date)),
    save: (id, expense) => change(() => updateExpense(id, expense), `Saved ${expense.item}, ${rupees(expense.amount)}`),
    edit: setEditing,
    remove: setRemoving,
  }

  return (
    <DataContext.Provider value={data}>
      <div className="eh">
        <aside className="eh-side"><Brand /><Menu page={page} /></aside>
        <div className="eh-top">
          <Brand />
          <button type="button" className="eh-icon" aria-label="Open menu" onClick={() => setMenuOpen(true)}><MenuIcon /></button>
        </div>

        <main className="eh-main" ref={main}>
          {expenses ? (
            <>
              {page === '' && <Dashboard />}
              {page === 'add' && <AddExpense key={query} filters={new URLSearchParams(query)} />}
              {page === 'transactions' && <Transactions key={query} filters={new URLSearchParams(query)} />}
              {page === 'categories' && <Categories />}
              {page === 'analytics' && <Analytics />}
              {page === 'ask' && <AskAi />}
              {page === 'budget' && <BudgetPlanner />}
              {page === 'settings' && <SettingsPage />}
            </>
          ) : problem ? (
            <div className="eh-empty" role="alert"><p>{problem}</p><button type="button" onClick={load}>Try again</button></div>
          ) : (
            <p className="eh-soft" role="status">Loading your expenses…</p>
          )}
        </main>

        {menuOpen && <Dialog title="Menu" className="eh-drawer" onClose={() => setMenuOpen(false)}><Menu page={page} onOpen={() => setMenuOpen(false)} /></Dialog>}
        {editing && (
          <Dialog title={`Edit ${editing.item}`} onClose={() => setEditing(null)}>
            <ExpenseForm expense={editing} onClose={() => setEditing(null)} />
          </Dialog>
        )}
        {removing && (
          <Confirm title={`Delete ${removing.item}?`} action="Delete" onClose={() => setRemoving(null)} onConfirm={() => change(() => deleteExpense(removing.id), `Deleted ${removing.item}`)}>
            {rupees(removing.amount)} on {data.showDate(removing.date)}. You cannot undo this.
          </Confirm>
        )}

        <div className="eh-message-area" role="status">
          {message && (
            <p className={`eh-message ${message.bad ? 'eh-message-bad' : ''}`}>
              {message.bad ? <TriangleAlert aria-hidden /> : <CircleCheck aria-hidden />}
              {message.text}
              <button type="button" className="eh-icon" aria-label="Dismiss" onClick={() => setMessage(null)}><X /></button>
            </p>
          )}
        </div>
      </div>
    </DataContext.Provider>
  )
}

/** The expenses that were part of what the tools sent back. */
function usedBy({ steps }: AgentAnswer, expenses: Expense[]) {
  const used = ({ result }: Step, e: Expense) => {
    if ('error' in result) return false
    if ('total' in result) return (result.category === 'All' || result.category === e.category) && (!result.month || result.month === monthOf(e.date))
    return result.date === e.date && result.item === e.item && result.amount === e.amount && result.category === e.category
  }
  return expenses.filter((e) => steps.some((step) => used(step, e)))
}
