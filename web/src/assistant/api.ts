export type Confidence = 'LOW' | 'MEDIUM' | 'HIGH'

/** Arrives after the text. answered and confidence are null if the AI left them out. */
export type Details = { answered: boolean | null; confidence: Confidence | null; followUpQuestions: string[] }

/** One question and its answer. */
export type Turn = {
  question: string
  text: string
  details?: Details
  /** Set when the answer comes from the leave policy: the headings it used, or none if the policy does not say. */
  policySources?: string[]
  state: 'writing' | 'done' | 'stopped' | 'failed'
}

/** Asks about the leave policy. Java passes the question to Python. Earlier turns are not sent. */
export async function askPolicy(question: string, signal: AbortSignal): Promise<{ answer: string; sources: string[] }> {
  const response = await fetch('/api/policy/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question }),
    signal,
  })
  if (!response.ok) throw new Error(`Request failed: ${response.status}`)
  return response.json()
}

/** Sends the question and the last few turns to our Java app. onText runs for each piece of the answer. */
export async function askLive(
  question: string,
  earlier: Turn[],
  signal: AbortSignal,
  onText: (text: string) => void,
): Promise<Details> {
  const history = earlier
    .filter((turn) => turn.text.trim())
    .slice(-6)
    .map((turn) => ({ question: turn.question, answer: turn.text.trim().slice(0, 2000) }))
  const response = await fetch('/api/assistant/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, history }),
    signal,
  })
  if (!response.ok || !response.body) throw new Error(`Request failed: ${response.status}`)

  // Each event is a few lines followed by an empty line. One network piece can hold half an event.
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let waiting = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) throw new Error('The answer ended early')
    waiting += value
    const events = waiting.split('\n\n')
    waiting = events.pop()!
    for (const event of events) {
      const name = event.match(/^event:(.*)$/m)?.[1].trim()
      const data = event.match(/^data:(.*)$/m)?.[1]
      if (name === 'text') onText(JSON.parse(data!).text)
      if (name === 'details') return JSON.parse(data!)
      if (name === 'failed') throw new Error('The AI could not finish the answer')
    }
  }
}
