import type { Step } from '../api'
import { Card, PageHead } from '../components/Card'
import ExpenseTable from '../components/ExpenseTable'
import QuestionBox from '../components/QuestionBox'
import { useData } from '../data'
import { monthName, rupees } from '../money'

export default function AskAi() {
  const { asked, ask } = useData()
  return (
    <>
      <PageHead title="Ask AI" note="The AI chooses which tools to use, and Python runs them. It can read your expenses, but never change them." />
      <Card><QuestionBox onAsk={ask} /></Card>
      <div className="eh-answers" aria-live="polite">
        {asked.map(({ id, question, outcome, used, error }) => (
          <Card key={id}>
            <p className="eh-soft">{question}</p>
            {!outcome && !error && <p>The agent is choosing its tools.</p>}
            {error && <p className="eh-problem">{error}</p>}
            {outcome && (
              <>
                <p className="eh-answer">{outcome.answer}</p>
                <h2>What the agent did</h2>
                {outcome.steps.length === 0 ? <p>It did not use any tools.</p> : (
                  <ol>
                    {outcome.steps.map((step, i) => <li key={i}>{describe(step)}<code>{step.tool} {step.arguments}</code></li>)}
                  </ol>
                )}
                {used.length > 0 && (
                  <details>
                    <summary>Expenses used for this answer ({used.length})</summary>
                    <ExpenseTable label="Expenses used for this answer" expenses={used} />
                  </details>
                )}
              </>
            )}
          </Card>
        ))}
      </div>
      {asked.length > 0 && <p className="eh-soft">Each question is answered on its own, so ask full questions. Answers disappear when you refresh the page.</p>}
    </>
  )
}

/** Says in plain words what a tool sent back. */
function describe({ tool, result }: Step) {
  if ('error' in result) return `That did not work: ${result.error}`
  if ('total' in result) {
    const what = result.category === 'All' ? 'all expenses' : result.category
    return `Added up ${what}${result.month ? ` in ${monthName(result.month)}` : ''}: ${rupees(result.total)}`
  }
  return `Found the ${tool === 'find_smallest_expense' ? 'smallest' : 'biggest'}: ${result.item}, ${rupees(result.amount)}`
}
