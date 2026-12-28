import type { Turn } from './api'

export type Chat = { id: string; turns: Turn[] }

const KEY = 'ask-ai-chats'
const MOST_CHATS = 50

/** Chats are saved in this browser only, newest first. */
export function loadChats(): Chat[] {
  try {
    const saved: Chat[] = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    // An answer that was still being written when the page closed will never finish.
    return saved.map((chat) => ({
      ...chat,
      turns: chat.turns.map((turn) => (turn.state === 'writing' ? { ...turn, state: 'stopped' } : turn)),
    }))
  } catch {
    return []
  }
}

export function saveChats(chats: Chat[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(chats.slice(0, MOST_CHATS)))
  } catch {
    // Storage is full or blocked. The chat still works until the page is closed.
  }
}

export const isWriting = (chat?: Chat) => chat?.turns.at(-1)?.state === 'writing'
