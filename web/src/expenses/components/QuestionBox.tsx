import { Send } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useData } from '../data'

const EXAMPLES = ['What was my biggest expense?', 'Did I spend more on food or travel?', 'How much did I spend this month?', 'Which month did I spend the most in?']

/** The question box of the AI agent, with example questions. */
export default function QuestionBox({ onAsk }: { onAsk: (question: string) => void }) {
  const { asking } = useData()
  const [question, setQuestion] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault() // stop the browser from reloading the page
    onAsk(question.trim())
    setQuestion('')
  }

  return (
    <div className="eh-question">
      <form onSubmit={submit}>
        <input aria-label="Your question" placeholder="How much did I spend on food?" maxLength={300} autoComplete="off" value={question} onChange={(e) => setQuestion(e.target.value)} />
        <button disabled={asking || !question.trim()}><Send aria-hidden />{asking ? 'Working…' : 'Ask'}</button>
      </form>
      <div className="eh-actions" role="group" aria-label="Example questions">
        {EXAMPLES.map((example) => (
          <button key={example} type="button" className="eh-chip" disabled={asking} onClick={() => onAsk(example)}>{example}</button>
        ))}
      </div>
    </div>
  )
}
