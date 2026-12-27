import { useState, type FormEvent } from 'react'
import { compare, type Result } from './api'

const SAMPLE = 'My order is 5 days late and nobody is answering me!'

const ABOUT: Record<string, string> = {
  Basic: 'One short instruction',
  'With rules': 'A role and clear limits',
  'With examples': 'The same rules, plus two sample replies',
}

export default function PromptLabPage() {
  const [complaint, setComplaint] = useState(SAMPLE)
  const [results, setResults] = useState<Result[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault() // stop the browser from reloading the page
    setLoading(true)
    setError('')
    setResults([])
    try {
      setResults(await compare(complaint))
    } catch {
      setError('Could not get the replies. Check that the Java app is running, then try again.')
    } finally {
      setLoading(false)
    }
  }

  // The longest bar is the reply that used the most tokens.
  const mostTokens = Math.max(1, ...results.map((r) => r.inputTokens + r.outputTokens))

  return (
    <main>
      <header>
        <h1>Prompt Lab</h1>
        <p>One complaint, one AI model, three prompts. See how the instructions change the reply.</p>
      </header>

      <form onSubmit={submit}>
        <label htmlFor="complaint">Customer complaint</label>
        <textarea
          id="complaint"
          rows={3}
          maxLength={1000}
          value={complaint}
          onChange={(event) => setComplaint(event.target.value)}
        />
        <button disabled={loading || !complaint.trim()}>{loading ? 'Asking the AI…' : 'Compare'}</button>
      </form>

      <div aria-live="polite">
        {loading && <p className="note">Asking three times, one after another. This can take about 10 seconds.</p>}
        {error && <p className="error">{error}</p>}
        {results.length > 0 && (
          <>
            <div className="cards">
              {results.map((result) => (
                <Card key={result.style} result={result} mostTokens={mostTokens} />
              ))}
            </div>
            <p className="note">The first call after a restart is often slower, so compare times on a second run.</p>
          </>
        )}
      </div>
    </main>
  )
}

function Card({ result, mostTokens }: { result: Result; mostTokens: number }) {
  const percent = (tokens: number) => `${(tokens / mostTokens) * 100}%`
  return (
    <article>
      <h2>{result.style}</h2>
      <p className="about">{ABOUT[result.style]}</p>
      <p className="reply">{result.reply}</p>
      <div className="bar" aria-hidden="true">
        <span className="sent" style={{ width: percent(result.inputTokens) }} />
        <span className="received" style={{ width: percent(result.outputTokens) }} />
      </div>
      <dl>
        <div><dt><i className="sent" />Tokens sent</dt><dd>{result.inputTokens}</dd></div>
        <div><dt><i className="received" />Tokens received</dt><dd>{result.outputTokens}</dd></div>
        <div><dt>Time</dt><dd>{(result.millis / 1000).toFixed(1)} s</dd></div>
      </dl>
    </article>
  )
}
