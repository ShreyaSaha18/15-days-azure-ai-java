// The same fields as the Result record in PromptLab.java.
export type Result = {
  style: string
  reply: string
  millis: number
  inputTokens: number
  outputTokens: number
}

/** Sends the complaint to our Java app, which asks the AI three times. */
export async function compare(complaint: string): Promise<Result[]> {
  const response = await fetch('/api/day01/compare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ complaint }),
  })
  if (!response.ok) throw new Error(`Request failed: ${response.status}`)
  return response.json()
}
