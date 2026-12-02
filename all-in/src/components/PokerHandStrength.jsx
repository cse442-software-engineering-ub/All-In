import { useEffect, useState } from 'react'
import { getHandStrength } from '../api/poker.js'
import './PokerHandStrength.css'

// Your hand's strength on the poker table (card 211), from Ethan's
// objStrength.php (card 217): how your best five cards rank among all
// 2,598,960 five-card poker hands. Only you see it.
//
// It shows your hand's name, a ladder of the 10 kinds of hand from high card
// up to royal flush with yours lit, a word for how good that is (Weak, Fair,
// Strong or Monster) and "Top X% of all poker hands": the share of hands that
// are as good as yours or better. Before the flop there are fewer than 5
// cards, so it says the strength shows on the flop.
//
// cards: your two cards plus the cards on the table. hand: your hand's name
// from the game ("two pair"), shown as it is. Hidden by the table when you've
// folded or are out of chips.

const ALL_HANDS = 2598960

// How many of the 2,598,960 hands are each kind, weakest first (the same
// counts as handLogic.php)
const KINDS = [
  ['High card', 1302540],
  ['Pair', 1098240],
  ['Two pair', 123552],
  ['Three of a kind', 54912],
  ['Straight', 10200],
  ['Flush', 5108],
  ['Full house', 3744],
  ['Four of a kind', 624],
  ['Straight flush', 36],
  ['Royal flush', 4],
]

// Which kind a hand is (0 = high card ... 9 = royal flush), from how many
// hands are a better kind: that's the sum of every kind above it.
function kindFromBetter(better) {
  let above = 0
  for (let k = KINDS.length - 1; k >= 0; k--) {
    if (above === better) return k
    above += KINDS[k][1]
  }
  return 0
}

// A word and a color for each kind
function tierOf(kind) {
  if (kind >= 4) return { word: 'Monster', cls: 'is-monster' }
  if (kind >= 2) return { word: 'Strong', cls: 'is-strong' }
  if (kind === 1) return { word: 'Fair', cls: 'is-fair' }
  return { word: 'Weak', cls: 'is-weak' }
}

// 49.88 → "50%", 7.61 → "7.6%", 0.7632 → "0.76%", 0.00154 → "0.0015%"
function formatTop(pct) {
  if (pct >= 10) return `${Math.round(pct)}%`
  if (pct >= 1) return `${Number(pct.toFixed(1))}%`
  return `${Number(pct.toPrecision(2))}%`
}

export default function PokerHandStrength({ cards, hand }) {
  const ready = cards.length >= 5 && cards.length <= 7
  const key = cards.join(',')
  // the newest answer, for the cards it was asked about
  const [answer, setAnswer] = useState(null)

  useEffect(() => {
    if (!ready) return undefined
    let live = true
    getHandStrength(key.split(','))
      .then((data) => { if (live) setAnswer({ key, data }) })
      .catch(() => { if (live) setAnswer({ key, error: true }) })
    return () => { live = false }
  }, [key, ready])

  const current = ready && answer?.key === key ? answer : null
  const data = current?.data
  const kind = data ? kindFromBetter(data.better) : null
  const tier = kind === null ? null : tierOf(kind)
  const top = data ? ((data.better + data.same) / ALL_HANDS) * 100 : null
  const best = data && data.better === 0 && kind === KINDS.length - 1

  let note
  if (!ready) note = 'Strength shows on the flop'
  else if (current?.error) note = "Couldn't check the strength"
  else if (!data) note = 'Checking…'
  else if (best) note = <>The best hand<span className="pkhs-long"> there is</span></>
  else note = <>Top <b>{formatTop(top)}</b><span className="pkhs-long"> of all poker hands</span></>

  const name = data ? KINDS[kind][0] : hand
  const valueText = data
    ? `${KINDS[kind][0]}: ${tier.word}, ${best ? 'the best hand there is' : `top ${formatTop(top)} of all poker hands`}`
    : note

  return (
    <div id="poker_hand_strength" className={`pkhs${tier ? ` ${tier.cls}` : ' is-waiting'}`}>
      <div className="pkhs-head">
        {name && <span id="poker_my_hand_name" className="pkhs-name">{name}</span>}
        {tier && <span id="poker_strength_label" className="pkhs-tier">{tier.word}</span>}
      </div>
      <div className="pkhs-meter" role="meter" aria-label="Hand strength" aria-valuemin={1} aria-valuemax={10}
        aria-valuenow={kind === null ? 0 : kind + 1} aria-valuetext={valueText}>
        {KINDS.map(([label], k) => (
          <span key={label} className={`pkhs-step${kind !== null && k <= kind ? ' is-lit' : ''}${k === kind ? ' is-mine' : ''}`}
            style={{ '--step': k }} title={label} />
        ))}
      </div>
      <p id="poker_strength_top" className="pkhs-note" aria-hidden="true">{note}</p>
    </div>
  )
}
