import { useEffect, useState } from 'react'
import AskAiPage from './assistant/AskAiPage'
import PromptLabPage from './day01/PromptLabPage'
import ExpenseHelperPage from './expenses/ExpenseHelperPage'
import LeaveAssistantPage from './leave/LeaveAssistantPage'

const PAGES = [
  { link: '#prompt-lab', name: 'Prompt Lab', Page: PromptLabPage },
  { link: '#ask-ai', name: 'Ask AI', Page: AskAiPage },
  { link: '#expense-helper', name: 'Expense Helper', Page: ExpenseHelperPage },
  { link: '#leave-assistant', name: 'Leave Assistant', Page: LeaveAssistantPage },
]

/** The menu. The part of the address after # decides which page is open. */
export default function App() {
  const [link, setLink] = useState(window.location.hash)

  useEffect(() => {
    const update = () => setLink(window.location.hash)
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])

  // Expense Helper has pages of its own, such as #expense-helper/transactions.
  const open = PAGES.find((page) => page.link === link.split(/[/?]/)[0]) ?? PAGES[0]

  // These two fill the whole window and have their own sidebar.
  if (open.Page === AskAiPage) return <AskAiPage />
  if (open.Page === ExpenseHelperPage) return <ExpenseHelperPage link={link} />

  return (
    <>
      <nav className="projects" aria-label="Projects">
        {PAGES.map(({ link, name }) => (
          <a key={link} href={link} aria-current={link === open.link ? 'page' : undefined}>{name}</a>
        ))}
      </nav>
      <open.Page />
    </>
  )
}
