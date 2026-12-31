import { rupees, shortRupees } from '../money'

export type Bar = { key: string; label: string; name: string; value: number; href?: string }

/** The next round number at or above the largest value: 1, 2, 2.5 or 5, then zeros. */
function roundUp(value: number) {
  const size = 10 ** Math.floor(Math.log10(Math.max(value, 1)))
  return [1, 2, 2.5, 5, 10].map((n) => n * size).find((n) => n >= value) ?? value
}

type Props = { label: string; bars: Bar[]; every?: number }

/** One bar for each day, weekday or month. Hover, tap or tab to a bar to see its amount. */
export default function BarChart({ label, bars, every = 1 }: Props) {
  const top = roundUp(Math.max(...bars.map((b) => b.value), 1))
  return (
    <div className="eh-chart" role="group" aria-label={label}>
      <div className="eh-axis" aria-hidden>
        <span>{shortRupees(top)}</span>
        <span>{shortRupees(top / 2)}</span>
        <span>₹0</span>
      </div>
      <div className="eh-bars">
        {bars.map((bar, i) => {
          const side = i < bars.length / 4 ? 'eh-tip-left' : i >= bars.length * 0.75 ? 'eh-tip-right' : ''
          const inside = (
            <>
              <span className="eh-bar" style={{ height: `${(bar.value / top) * 100}%` }} />
              <span className={`eh-tip ${side}`} aria-hidden><b>{rupees(bar.value)}</b> {bar.name}</span>
              <span className="eh-tick" aria-hidden>{i % every === 0 ? bar.label : ''}</span>
            </>
          )
          return bar.value > 0 && bar.href
            ? <a key={bar.key} className="eh-col" href={bar.href} aria-label={`${bar.name}: ${rupees(bar.value)}`}>{inside}</a>
            : <div key={bar.key} className="eh-col">{inside}{bar.value > 0 && <span className="eh-hidden">{bar.name}: {rupees(bar.value)}</span>}</div>
        })}
      </div>
    </div>
  )
}
