import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { askLive, askPolicy, type Turn } from './api'
import { isWriting, loadChats, saveChats, type Chat } from './chats'
import Icon from './Icon'
import Message from './Message'
import Sidebar from './Sidebar'
import './assistant.css'

const SUGGESTIONS = [
  { title: 'Explain something', prompt: 'How does HTTPS keep my data private?' },
  { title: 'Compare two things', prompt: 'Compare SQL and NoSQL databases in a table.' },
  { title: 'Write some code', prompt: 'Write a Java method that checks if a word is a palindrome.' },
  { title: 'Make a plan', prompt: 'Make a 7-day plan to learn Spring Boot basics.' },
]

const POLICY_SUGGESTIONS = [
  { title: 'Unused leave', prompt: 'Can I keep my unused holidays for next year?' },
  { title: 'Sick leave', prompt: 'When do I need a doctor\'s note?' },
  { title: 'New parents', prompt: 'How long can a new father stay home?' },
  { title: 'Not in the policy', prompt: 'What is the dress code?' },
]

export default function AskAiPage() {
  const [chats, setChats] = useState<Chat[]>(loadChats)
  const [openId, setOpenId] = useState<string | null>(null) // null shows the welcome screen
  const [question, setQuestion] = useState('')
  const [usePolicy, setUsePolicy] = useState(false) // answer from the leave policy instead of general knowledge
  const [menuShown, setMenuShown] = useState(false)
  const running = useRef(new Map<string, AbortController>())
  const scroller = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const followText = useRef(true)

  const chat = chats.find((c) => c.id === openId)
  const writing = isWriting(chat)

  useEffect(() => {
    // Wait for a short pause, so we do not save on every word.
    const timer = setTimeout(() => saveChats(chats), 300)
    return () => clearTimeout(timer)
  }, [chats])

  useEffect(() => {
    // Another tab changed the chats. Use its list, so the two tabs do not overwrite each other.
    const update = () => { if (running.current.size === 0) setChats(loadChats()) }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenuShown(false) }
    window.addEventListener('storage', update)
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('storage', update)
      window.removeEventListener('keydown', escape)
    }
  }, [])

  // Follow the answer as it grows, unless the user scrolled up to read.
  useLayoutEffect(() => {
    const box = scroller.current
    if (box && followText.current) box.scrollTop = box.scrollHeight
  }, [chat])

  // Grow the box with the text.
  useLayoutEffect(() => {
    const box = input.current!
    box.style.height = 'auto'
    box.style.height = `${box.scrollHeight}px`
  }, [question])

  function open(id: string | null) {
    followText.current = true
    setOpenId(id)
    setMenuShown(false)
    if (id === null) input.current?.focus()
  }

  function remove(id: string) {
    running.current.get(id)?.abort()
    setChats((all) => all.filter((c) => c.id !== id))
    if (id === openId) setOpenId(null)
  }

  async function send(text: string, earlier: Turn[], fromPolicy: boolean) {
    const id = openId ?? crypto.randomUUID()
    if (running.current.has(id)) return
    const stop = new AbortController()
    running.current.set(id, stop)
    followText.current = true
    setOpenId(id)
    setChats((all) => [
      { id, turns: [...earlier, { question: text, text: '', state: 'writing', policySources: fromPolicy ? [] : undefined }] },
      ...all.filter((c) => c.id !== id),
    ])

    // Changes only the newest turn of this chat, even if the user has opened another one.
    const update = (change: (turn: Turn) => Turn) =>
      setChats((all) => all.map((c) => (c.id === id ? { ...c, turns: c.turns.with(-1, change(c.turns.at(-1)!)) } : c)))

    try {
      if (fromPolicy) {
        const { answer, sources } = await askPolicy(text, stop.signal)
        update((turn) => ({ ...turn, text: answer, policySources: sources, state: 'done' }))
        return
      }
      const details = await askLive(text, earlier, stop.signal, (piece) =>
        update((turn) => ({ ...turn, text: turn.text + piece })))
      update((turn) => ({ ...turn, details, state: 'done' }))
    } catch {
      update((turn) => ({ ...turn, state: stop.signal.aborted ? 'stopped' : 'failed' }))
    } finally {
      running.current.delete(id)
    }
  }

  const latestSend = useRef(send)
  latestSend.current = send
  const turns = chat?.turns ?? []
  const latestTurns = useRef(turns)
  latestTurns.current = turns
  // These stay the same between renders, so finished answers are not drawn again for every new word.
  const askNext = useCallback((text: string) => { latestSend.current(text, latestTurns.current, false) }, [])
  const retry = useCallback(() => {
    const last = latestTurns.current.at(-1)!
    latestSend.current(last.question, latestTurns.current.slice(0, -1), last.policySources !== undefined)
  }, [])

  function submit(event: FormEvent) {
    event.preventDefault() // stop the browser from reloading the page
    if (!question.trim() || writing) return
    send(question.trim(), turns, usePolicy)
    setQuestion('')
  }

  return (
    <div className="ka">
      <Sidebar chats={chats} openId={openId} shown={menuShown} onOpen={open} onDelete={remove}
        onClose={() => setMenuShown(false)} />

      <main className="ka-main">
        <div className="ka-top ka-small-only">
          <button type="button" className="ka-icon" aria-label="Open chat list" aria-expanded={menuShown}
            aria-controls="chats" onClick={() => setMenuShown(true)}><Icon name="menu" /></button>
          <strong>AI Knowledge Assistant</strong>
          <button type="button" className="ka-icon" aria-label="New chat" onClick={() => open(null)}><Icon name="plus" /></button>
        </div>

        <div
          className="ka-scroll"
          ref={scroller}
          onScroll={(event) => {
            const box = event.currentTarget
            followText.current = box.scrollHeight - box.scrollTop - box.clientHeight < 60
          }}
        >
          {chat ? (
            <div className="ka-column">
              {turns.map((turn, i) => (
                <Message key={i} turn={turn} isLast={i === turns.length - 1} onAsk={askNext} onRetry={retry} />
              ))}
            </div>
          ) : (
            <div className="ka-column ka-welcome">
              <h1>What would you like to know?</h1>
              <p>
                {usePolicy
                  ? 'Ask about the leave policy. Each answer shows which part it came from.'
                  : 'Ask a question, then keep going. The AI uses your recent messages to understand the next one.'}
              </p>
              <div className="ka-suggestions">
                {(usePolicy ? POLICY_SUGGESTIONS : SUGGESTIONS).map(({ title, prompt }) => (
                  <button key={title} type="button" onClick={() => send(prompt, [], usePolicy)}>
                    <strong>{title}</strong>
                    <span>{prompt}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        <p className="ka-hidden" role="status">
          {writing ? 'The AI is writing an answer' : turns.at(-1)?.state === 'done' ? 'The answer is ready' : ''}
        </p>

        <form className="ka-form" onSubmit={submit}>
          <fieldset className="ka-from">
            <legend>Answer from</legend>
            <label><input type="radio" name="from" checked={!usePolicy} onChange={() => setUsePolicy(false)} />General knowledge</label>
            <label><input type="radio" name="from" checked={usePolicy} onChange={() => setUsePolicy(true)} />Leave policy</label>
          </fieldset>
          <div className="ka-box">
            <textarea
              ref={input}
              rows={1}
              maxLength={500}
              aria-label="Your question"
              placeholder={usePolicy ? 'Ask about the leave policy' : chat ? 'Ask a follow-up question' : 'Ask anything'}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                // Enter sends. Shift + Enter starts a new line.
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault()
                  event.currentTarget.form?.requestSubmit()
                }
              }}
            />
            {writing ? (
              <button key="stop" type="button" className="ka-send" aria-label="Stop answering"
                onClick={() => running.current.get(openId!)?.abort()}><Icon name="stop" /></button>
            ) : (
              <button key="send" className="ka-send" aria-label="Send" disabled={!question.trim()}><Icon name="send" /></button>
            )}
          </div>
          <p className="ka-quiet">
            {question.length >= 400
              ? `${question.length} of 500 characters`
              : usePolicy
                ? 'The policy is made up. Ask full questions, because earlier messages are not used here.'
                : 'AI can be wrong, and it has no live data such as news or prices.'}
          </p>
        </form>
      </main>
    </div>
  )
}
