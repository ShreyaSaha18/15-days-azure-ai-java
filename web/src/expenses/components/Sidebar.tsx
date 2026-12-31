import { CalendarDays, ChartColumn, CirclePlus, FlaskConical, LayoutDashboard, MessageSquare, ReceiptText, Settings, Sparkles, Tags, Target, Wallet } from 'lucide-react'
import { linkTo } from '../data'

export const LINKS = [
  { page: '', name: 'Dashboard', Icon: LayoutDashboard },
  { page: 'add', name: 'Add Expense', Icon: CirclePlus },
  { page: 'transactions', name: 'Transactions', Icon: ReceiptText },
  { page: 'categories', name: 'Categories', Icon: Tags },
  { page: 'analytics', name: 'Analytics', Icon: ChartColumn },
  { page: 'ask', name: 'Ask AI', Icon: Sparkles },
  { page: 'budget', name: 'Budget Planner', Icon: Target },
  { page: 'settings', name: 'Settings', Icon: Settings },
]

export function Brand() {
  return <p className="eh-brand"><Wallet aria-hidden />Expense Helper</p>
}

/** The same menu is used at the side, and inside the phone menu. */
export function Menu({ page, onOpen }: { page: string; onOpen?: () => void }) {
  return (
    <>
      <nav className="eh-nav" aria-label="Expense Helper">
        {LINKS.map(({ page: link, name, Icon }) => (
          <a key={link} href={linkTo(link)} aria-current={link === page ? 'page' : undefined} onClick={onOpen}><Icon aria-hidden />{name}</a>
        ))}
      </nav>
      <nav className="eh-nav eh-nav-other" aria-label="Other projects">
        <p className="eh-soft">Other projects</p>
        <a href="#prompt-lab"><FlaskConical aria-hidden />Prompt Lab</a>
        <a href="#ask-ai"><MessageSquare aria-hidden />Ask AI chat</a>
        <a href="#leave-assistant"><CalendarDays aria-hidden />Leave Assistant</a>
      </nav>
    </>
  )
}
