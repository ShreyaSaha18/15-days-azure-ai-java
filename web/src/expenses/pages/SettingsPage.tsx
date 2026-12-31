import { Download, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { restoreExample } from '../api'
import { Card, PageHead } from '../components/Card'
import Confirm from '../components/Confirm'
import { useData } from '../data'
import { count, DATE_STYLES, downloadCsv, type DateStyle } from '../money'
import { ROWS } from '../saved'

export default function SettingsPage() {
  const { expenses, settings, setSettings, change } = useData()
  const [confirming, setConfirming] = useState(false)

  return (
    <>
      <PageHead title="Settings" />
      <Card title="Display" note="Saved in this browser.">
        <div className="eh-settings">
          <label>
            Dates look like
            <select value={settings.dateStyle} onChange={(e) => setSettings({ ...settings, dateStyle: e.target.value as DateStyle })}>
              {Object.entries(DATE_STYLES).map(([key, { name }]) => <option key={key} value={key}>{name}</option>)}
            </select>
          </label>
          <label>
            Transactions on each page
            <select value={settings.rows} onChange={(e) => setSettings({ ...settings, rows: Number(e.target.value) })}>
              {ROWS.map((n) => <option key={n}>{n}</option>)}
            </select>
          </label>
        </div>
      </Card>
      <Card title="Your data" note={`${count(expenses.length, 'expense')}, saved on this computer.`}>
        <div className="eh-actions">
          <button type="button" className="eh-quiet" disabled={!expenses.length} onClick={() => downloadCsv(expenses)}><Download aria-hidden />Download CSV</button>
          <button type="button" className="eh-quiet" onClick={() => setConfirming(true)}><RotateCcw aria-hidden />Restore example expenses</button>
        </div>
      </Card>
      {confirming && (
        <Confirm title="Restore the example expenses?" action="Restore example" onClose={() => setConfirming(false)} onConfirm={() => change(restoreExample, 'Example expenses restored')}>
          This replaces your {count(expenses.length, 'expense')} with the 12 made-up ones. To keep yours, download the CSV first.
        </Confirm>
      )}
    </>
  )
}
