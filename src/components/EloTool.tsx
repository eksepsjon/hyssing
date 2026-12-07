import { useEffect, useMemo, useState } from 'react'
import { margin, nextPair, parseItems, ranking, type Match, type Outcome } from '../tools/elo'
import CopyButton from './CopyButton'

const storageKey = 'hyssing.elo'

interface Saved {
  text: string
  items: string[]
  matches: Match[]
  ranking: boolean
}

function load(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    if (saved && typeof saved.text === 'string' && Array.isArray(saved.items) && Array.isArray(saved.matches)) return saved
  } catch {
    // Start over if what was saved cannot be read.
  }
  return { text: '', items: [], matches: [], ranking: false }
}

export default function EloTool() {
  const [state, setState] = useState(load)
  const { text, items, matches } = state

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(state))
  }, [state])

  const parsed = useMemo(() => parseItems(text), [text])
  // Comparisons between items that are still in the list, which are the ones that count.
  const kept = useMemo(() => {
    const set = new Set(parsed.items)
    return matches.filter((m) => set.has(m.a) && set.has(m.b)).length
  }, [parsed.items, matches])

  function start() {
    const set = new Set(parsed.items)
    // Comparisons with removed items are dropped, so the history (and undo) only holds what counts.
    setState({ text, items: parsed.items, matches: matches.filter((m) => set.has(m.a) && set.has(m.b)), ranking: true })
  }

  if (!state.ranking) {
    return (
      <>
        <section className="elo-setup">
          <div className="pane-header">
            <h2>Items, one per line</h2>
            <button className="link" onClick={() => setState({ ...state, text: '' })} disabled={!text}>
              Clear
            </button>
          </div>
          <textarea
            value={text}
            onChange={(e) => setState({ ...state, text: e.target.value })}
            placeholder={'Pizza\nSushi\nTacos\nRamen'}
            spellCheck={false}
            aria-label="Items, one per line"
          />
        </section>
        <div className="toolbar">
          <button className="primary" onClick={start} disabled={parsed.items.length < 2}>
            {kept > 0 ? 'Continue ranking' : 'Start ranking'}
          </button>
          <span className="muted small">
            {parsed.items.length} items
            {parsed.duplicates > 0 && `, ${parsed.duplicates} repeated ${parsed.duplicates === 1 ? 'line' : 'lines'} ignored`}
            {kept > 0 && ` · ${kept} earlier ${kept === 1 ? 'comparison' : 'comparisons'} kept`}
            {matches.length > kept && ` · ${matches.length - kept} with removed items will be dropped`}
          </span>
          {matches.length > 0 && (
            <button className="link" onClick={() => setState({ ...state, matches: [] })}>
              Forget comparisons
            </button>
          )}
        </div>
      </>
    )
  }

  return (
    <Ranking
      items={items}
      matches={matches}
      setMatches={(update) => setState((s) => ({ ...s, matches: update(s.matches) }))}
      onEdit={() => setState((s) => ({ ...s, ranking: false }))}
    />
  )
}

function Ranking(props: {
  items: string[]
  matches: Match[]
  setMatches: (update: (matches: Match[]) => Match[]) => void
  onEdit: () => void
}) {
  const { items, matches, setMatches } = props
  const [pair, setPair] = useState(() => nextPair(items, matches))
  const standings = useMemo(() => ranking(items, matches), [items, matches])

  function answer(outcome: Outcome) {
    if (!pair) return
    const match = { a: pair[0], b: pair[1], outcome }
    setMatches((m) => [...m, match])
    setPair(nextPair(items, [...matches, match]))
  }

  function skip() {
    if (pair) setPair(nextPair(items, matches, Math.random, { a: pair[0], b: pair[1] }))
  }

  function undo() {
    const last = matches.at(-1)
    if (!last) return
    setMatches((m) => m.slice(0, -1))
    // Ask the undone question again.
    setPair([last.a, last.b])
  }

  // Keyboard: ← picks A, → picks B, ↓ or = is a tie, S skips, Backspace undoes.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select')) return
      const action = { ArrowLeft: 'a', ArrowRight: 'b', ArrowDown: 'tie', '=': 'tie', s: 'skip', Backspace: 'undo' }[e.key]
      if (!action) return
      e.preventDefault()
      if (action === 'skip') skip()
      else if (action === 'undo') undo()
      else answer(action as Outcome)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const report = standings.map((s, i) => `${i + 1}. ${s.item} (${Math.round(s.rating)} ±${Math.round(margin(s.rd))})`).join('\n')
  const averageMargin = standings.reduce((sum, s) => sum + margin(s.rd), 0) / standings.length

  return (
    <div className="elo">
      <section>
        <div className="pane-header">
          <h2>Which is better?</h2>
          <button className="link" onClick={props.onEdit}>
            Edit items
          </button>
        </div>
        {pair && (
          <div className="elo-choices">
            <button className="elo-choice" onClick={() => answer('a')}>
              <span className="elo-key">←</span>
              {pair[0]}
            </button>
            <button className="elo-choice" onClick={() => answer('b')}>
              <span className="elo-key">→</span>
              {pair[1]}
            </button>
          </div>
        )}
        <div className="toolbar elo-actions">
          <button onClick={() => answer('tie')} title="Shortcut: ↓">
            Equal
          </button>
          <button onClick={skip} title="Shortcut: S">
            Skip
          </button>
          <button onClick={undo} disabled={matches.length === 0} title="Shortcut: Backspace">
            Undo
          </button>
        </div>
        <p className="muted small">
          {matches.length} {matches.length === 1 ? 'comparison' : 'comparisons'} · average confidence ±{Math.round(averageMargin)} points.
          Keep going until the order stops changing and the margins are small. Keys: ← → pick, ↓ equal, S skip, Backspace undo.
        </p>
      </section>

      <section>
        <div className="pane-header">
          <h2>Ranking</h2>
          <CopyButton text={report} label="Copy ranking" />
        </div>
        <div className="elo-table-wrap">
          <table className="elo-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Item</th>
                <th className="num">Rating</th>
                <th className="num" title="95% confidence interval of the rating">
                  Confidence
                </th>
                <th className="num" title="Wins – losses – ties">
                  W–L–T
                </th>
              </tr>
            </thead>
            <tbody>
              {standings.map((s, i) => {
                const m = margin(s.rd)
                return (
                  <tr key={s.item} className={pair?.includes(s.item) ? 'current' : undefined}>
                    <td className="muted">{i + 1}</td>
                    <td>{s.item}</td>
                    <td className="num">{Math.round(s.rating)}</td>
                    <td className="num">
                      <span className="elo-confidence">
                        <span className="elo-bar" aria-hidden="true">
                          <span style={{ width: `${Math.max(0, Math.min(100, (1 - m / margin(350)) * 100 + 8))}%` }} />
                        </span>
                        ±{Math.round(m)}
                      </span>
                    </td>
                    <td className="num">
                      {s.wins}–{s.losses}–{s.ties}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
