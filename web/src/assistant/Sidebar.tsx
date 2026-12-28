import type { Chat } from './chats'
import Icon from './Icon'

type Props = {
  chats: Chat[]
  openId: string | null
  shown: boolean
  onOpen: (id: string | null) => void
  onDelete: (id: string) => void
  onClose: () => void
}

/** Always visible on a wide screen. On a small screen it slides in over the chat. */
export default function Sidebar({ chats, openId, shown, onOpen, onDelete, onClose }: Props) {
  return (
    <>
      {shown && <div className="ka-shade" onClick={onClose} />}
      <aside id="chats" className={shown ? 'ka-side shown' : 'ka-side'} aria-label="Chats">
        <div className="ka-brand">
          <span className="ka-mark"><Icon name="book" /></span>
          <strong>AI Knowledge Assistant</strong>
          <button type="button" className="ka-icon ka-small-only" aria-label="Close chat list" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        <button type="button" className="ka-new" onClick={() => onOpen(null)}><Icon name="plus" />New chat</button>

        <h2>Your chats</h2>
        {chats.length === 0 && <p className="ka-quiet">Chats you start will appear here.</p>}
        <ul className="ka-chats">
          {chats.map((chat) => (
            <li key={chat.id} className={chat.id === openId ? 'open' : undefined}>
              <button
                type="button"
                className="ka-chat"
                title={chat.turns[0].question}
                aria-current={chat.id === openId ? 'true' : undefined}
                onClick={() => onOpen(chat.id)}
              >
                {chat.turns[0].question}
              </button>
              <button
                type="button"
                className="ka-icon ka-delete"
                aria-label={`Delete chat: ${chat.turns[0].question}`}
                onClick={() => {
                  if (window.confirm('Delete this chat? You cannot get it back.')) onDelete(chat.id)
                }}
              >
                <Icon name="trash" />
              </button>
            </li>
          ))}
        </ul>
        <div className="ka-foot">
          <p className="ka-quiet">Chats are saved in this browser only.</p>
          <a href="#prompt-lab">Go to Prompt Lab</a>
        </div>
      </aside>
    </>
  )
}
