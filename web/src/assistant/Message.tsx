import { memo, useState } from 'react'
import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { Confidence, Turn } from './api'
import Icon from './Icon'

const SURE: Record<Confidence, string> = {
  HIGH: 'The AI says it is sure. Still check anything important.',
  MEDIUM: 'The AI is only partly sure. Check this before you use it.',
  LOW: 'The AI is not sure. Treat this as a guess.',
}

const PLUGINS = [remarkGfm]
const COMPONENTS: Components = {
  a: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>,
  // Wide tables scroll on their own, so the page never moves sideways.
  table: ({ children }) => <div className="ka-table"><table>{children}</table></div>,
}

type Props = { turn: Turn; isLast: boolean; onAsk: (question: string) => void; onRetry: () => void }

export default memo(function Message({ turn, isLast, onAsk, onRetry }: Props) {
  const { details, state, policySources } = turn
  return (
    <article className="ka-turn">
      <h2 className="ka-question">{turn.question}</h2>
      <div className="ka-answer" aria-busy={state === 'writing'}>
        {/* Raw HTML is ignored by default. Images are blocked, because loading one contacts another website. */}
        <div className="ka-text">
          <Markdown remarkPlugins={PLUGINS} components={COMPONENTS} disallowedElements={['img']}>{turn.text}</Markdown>
        </div>
        {state === 'writing' && !turn.text && (
          <p className="ka-thinking"><span className="ka-dots"><i /><i /><i /></span>Thinking</p>
        )}
        {state === 'stopped' && <p className="ka-quiet">You stopped this answer.</p>}
        {state === 'failed' && (
          <p className="ka-error">
            {turn.text ? 'The answer was cut off.' : policySources ? 'Could not get an answer. Check that the Java app and Ask My Policy are running.'
              : 'Could not get an answer. Check that the Java app is running.'}
          </p>
        )}
        {state === 'done' && !!policySources?.length && (
          <p className="ka-sure">From the leave policy: {policySources.join(', ')}</p>
        )}
        {state === 'done' && details && (details.confidence || details.answered === false) && (
          <p className={`ka-sure ${(details.confidence ?? 'LOW').toLowerCase()}`}>
            {details.answered === false
              ? 'The AI could not answer this. Add more detail, or check another source.'
              : SURE[details.confidence!]}
          </p>
        )}
        {state !== 'writing' && (
          <div className="ka-tools">
            {turn.text && <CopyButton text={turn.text.trim()} />}
            {isLast && state !== 'done' && (
              <button type="button" className="ka-tool" onClick={onRetry}><Icon name="retry" />Try again</button>
            )}
          </div>
        )}
        {isLast && state === 'done' && !!details?.followUpQuestions.length && (
          <section className="ka-next">
            <h3>Ask next</h3>
            {details.followUpQuestions.map((next) => (
              <button key={next} type="button" onClick={() => onAsk(next)}>{next}</button>
            ))}
          </section>
        )}
      </div>
    </article>
  )
})

function CopyButton({ text }: { text: string }) {
  const [label, setLabel] = useState('Copy')

  async function copy() {
    const copied = await navigator.clipboard.writeText(text).then(() => true, () => copyOldWay(text))
    setLabel(copied ? 'Copied' : 'Could not copy')
    setTimeout(() => setLabel('Copy'), 2000)
  }

  return (
    <button type="button" className="ka-tool" onClick={copy}>
      <Icon name={label === 'Copied' ? 'check' : 'copy'} /><span aria-live="polite">{label}</span>
    </button>
  )
}

/** Some built-in browsers block the clipboard, but still allow copying selected text. */
function copyOldWay(text: string) {
  const box = document.createElement('textarea')
  box.value = text
  box.style.position = 'fixed'
  document.body.append(box)
  box.select()
  const copied = document.execCommand('copy')
  box.remove()
  return copied
}
