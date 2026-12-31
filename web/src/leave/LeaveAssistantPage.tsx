import { useEffect, useRef, useState, type FormEvent } from 'react'
import { askAssistant, loadLeave, type AgentAnswer, type Balance, type Leave, type LeaveData, type Step } from './api'
import './leave.css'

const EXAMPLES = ['How many days do I have left?', 'Can I carry unused leave into next year?', 'Can I take 5 days off next week?']
const MAX_MEMORY = 6 // Java and Python accept at most this many earlier questions
const STATUS = { taken: 'Taken', approved: 'Approved' }

type Entry = { id: number; question: string; reply?: AgentAnswer; problem?: string }

export default function LeaveAssistantPage() {
  const [data, setData] = useState<LeaveData | null>(null)
  const [problem, setProblem] = useState('')
  const [entries, setEntries] = useState<Entry[]>([])
  const [question, setQuestion] = useState('')
  const [waiting, setWaiting] = useState(false)
  const form = useRef<HTMLFormElement>(null)

  useEffect(() => {
    loadLeave().then(setData, () => setProblem('Could not load your leave. Start the Java app and leave-assistant, then refresh.'))
  }, [])

  useEffect(() => {
    if (entries.length) form.current?.scrollIntoView({ block: 'nearest' })
  }, [entries])

  async function ask(text: string) {
    if (!text.trim() || waiting) return
    const id = Date.now()
    const history = entries.flatMap(({ question, reply }) => (reply ? [{ question, answer: reply.answer }] : [])).slice(-MAX_MEMORY)
    setWaiting(true)
    setQuestion('')
    setEntries((all) => [...all, { id, question: text.trim() }])
    const outcome = await askAssistant(text.trim(), history).then((reply) => ({ reply }), (error: Error) => ({ problem: error.message }))
    setEntries((all) => all.map((entry) => (entry.id === id ? { ...entry, ...outcome } : entry)))
    setWaiting(false)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    ask(question)
  }

  return (
    <main>
      <header>
        <h1>Leave Assistant</h1>
        <p>Ask about your days or the leave policy. The AI chooses where to look. It cannot send or change leave.</p>
      </header>

      <div className="la-columns">
        <section className="la-chat" aria-labelledby="la-chat">
          <h2 id="la-chat">Ask about your leave</h2>
          <p className="note">Ask follow-up questions too, such as “And sick days?”. It remembers your last {MAX_MEMORY} questions.</p>

          {entries.length === 0 && (
            <div className="la-examples" role="group" aria-label="Example questions">
              {EXAMPLES.map((text) => (
                <button key={text} type="button" className="la-quiet" disabled={waiting} onClick={() => ask(text)}>{text}</button>
              ))}
            </div>
          )}

          <div className="la-answers" aria-live="polite">
            {entries.map((entry) => (
              <div key={entry.id} className="la-entry">
                <p className="la-you">{entry.question}</p>
                {entry.reply && <Reply reply={entry.reply} />}
                {entry.problem && <p className="error">{entry.problem}</p>}
                {!entry.reply && !entry.problem && <p className="note">Looking for the answer…</p>}
              </div>
            ))}
          </div>

          <form onSubmit={submit} ref={form}>
            <label htmlFor="la-question">Your question</label>
            <div className="la-ask">
              <input id="la-question" value={question} maxLength={300} onChange={(event) => setQuestion(event.target.value)} />
              <button disabled={waiting || !question.trim()}>Ask</button>
            </div>
          </form>
          {entries.length > 0 && (
            <button type="button" className="la-quiet la-new" disabled={waiting} onClick={() => setEntries([])}>Start a new conversation</button>
          )}
        </section>

        <div className="la-side">
          {problem && <p className="error" role="alert">{problem}</p>}
          {data && (
            <>
              <section aria-labelledby="la-days">
                <h2 id="la-days">Your days in {data.today.slice(0, 4)}</h2>
                <p className="note">Made-up data. Here, today is {date(data.today, true)}.</p>
                {data.balances.map((balance) => <Days key={balance.kind} balance={balance} />)}
              </section>

              <section aria-labelledby="la-list">
                <h2 id="la-list">Your leave</h2>
                <ul className="la-list">
                  {data.leave.map((l) => (
                    <li key={l.start}>
                      <span><b>{dates(l)}</b>{l.kind}, {count(l.days)}</span>
                      <span className="la-status"><i className={`la-day la-${l.status}`} aria-hidden />{STATUS[l.status]}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}
        </div>
      </div>
    </main>
  )
}

function Reply({ reply }: { reply: AgentAnswer }) {
  return (
    <div className="la-ai">
      <p>{reply.answer}</p>
      <div className="la-steps">
        <b>What the AI chose</b>
        {reply.steps.length === 0 && <p>No tool. It answered without looking anything up.</p>}
        <ol>
          {reply.steps.map((step, i) => <li key={i}>{describe(step)}<code>{step.tool} {step.arguments}</code></li>)}
        </ol>
      </div>
    </div>
  )
}

/** Turns one step into words. The code line under it shows the AI's exact request. */
function describe({ result }: Step) {
  if ('left' in result) return <span><b>Balance:</b> {result.kind}, {count(result.left)} left</span>
  if ('enoughNotice' in result) {
    return (
      <span>
        <b>Notice:</b> {date(result.start)} is {result.workingDays} working days away. {result.needed} needed, so {result.enoughNotice ? 'enough' : 'not enough'}.
      </span>
    )
  }
  if ('parts' in result) {
    return (
      <details>
        <summary><b>Policy:</b> read {result.parts.length} parts</summary>
        {result.parts.map((part) => <p key={part}>{part}</p>)}
      </details>
    )
  }
  return <span><b>Problem:</b> {result.error}</span>
}

/** One square for each day of the year's leave, so you can see how much is gone. */
function Days({ balance }: { balance: Balance }) {
  const squares = [...Array(balance.taken).fill('la-taken'), ...Array(balance.approved).fill('la-approved'), ...Array(balance.left).fill('')]
  return (
    <div className="la-balance">
      <p><span>{balance.kind}</span><strong>{count(balance.left)} left</strong></p>
      <div className="la-days" aria-hidden>{squares.map((name, i) => <i key={i} className={`la-day ${name}`} />)}</div>
      <p className="note">{balance.taken} taken, {balance.approved} approved, {balance.yearly} for the year</p>
    </div>
  )
}

const count = (days: number) => `${days} day${days === 1 ? '' : 's'}`

function date(text: string, full = false) {
  const style: Intl.DateTimeFormatOptions = full ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long' }
  return new Date(`${text}T00:00`).toLocaleDateString('en-GB', style)
}

const dates = ({ start, end }: Leave) => (start === end ? date(start) : `${date(start)} to ${date(end)}`)
