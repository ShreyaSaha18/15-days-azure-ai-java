import { useEffect, useState } from 'react'
import AskAiPage from './assistant/AskAiPage'
import PromptLabPage from './day01/PromptLabPage'

const PAGES = [
  { link: '#prompt-lab', name: 'Prompt Lab', Page: PromptLabPage },
  { link: '#ask-ai', name: 'Ask AI', Page: AskAiPage },
]

/** The menu. The part of the address after # decides which page is open. */
export default function App() {
  const [link, setLink] = useState(window.location.hash)

  useEffect(() => {
    const update = () => setLink(window.location.hash)
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])

  const open = PAGES.find((page) => page.link === link) ?? PAGES[0]

  // Ask AI fills the whole window and has its own sidebar.
  if (open.Page === AskAiPage) return <AskAiPage />

  return (
    <>
      <nav aria-label="Projects">
        {PAGES.map(({ link, name }) => (
          <a key={link} href={link} aria-current={link === open.link ? 'page' : undefined}>{name}</a>
        ))}
      </nav>
      <open.Page />
    </>
  )
}
