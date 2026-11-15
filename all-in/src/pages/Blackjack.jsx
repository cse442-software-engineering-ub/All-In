import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useBalance } from '../context/BalanceContext.jsx'
import { blackjackAction } from '../api/blackjack.js'
import { getProfile } from '../api/profile.js'
import Avatar from '../components/Avatar.jsx'
import BlackjackDealer from '../components/BlackjackDealer.jsx'
import HowToPlayButton from '../components/HowToPlay.jsx'
import { playTableSound, roundEndSound } from '../audio/blackjackSounds.js'
import {
  CHIPS, MIN_BET, cardName, chipColor, chipsFor, dealerReaction, formatCoins,
  friendlyError, parseCard, resultTag, signed, sumChips, totalLabel,
} from '../utils/blackjackTable.js'
import './Blackjack.css'

// Blackjack table (card 142). The server (api/gameLogic/blackjackGame.php,
// card 140) shuffles, deals and settles; every button sends one action and
// gets back the whole round. This page turns each reply into animations:
// it compares the reply with the cards already on the table and deals the
// new ones one at a time from the shoe, flips the hole card, then shows the
// results.
//
// Page phases: loading -> betting -> (insurance) -> player -> over -> betting.
// `busy` is on while a request or an animation runs; every button and key is
// ignored then, so double-clicks can't break a round.

const LOBBY = '/home'
const PREFS_KEY = 'allin.blackjack.prefs'
const STATS_KEY = 'allin.blackjack.stats'
const LAST_BET_KEY = 'allin.blackjack.lastBet'
// sounds: the table's own switch (card 193); Profile's Sound Effects / Mute All still apply
const DEFAULT_PREFS = { sounds: true, fast: false, felt: 'green', timer: false, autoNext: true }
const EMPTY_STATS = { hands: 0, wins: 0, losses: 0, pushes: 0, blackjacks: 0, biggestWin: 0, streak: 0 }
const TURN_SECONDS = 15
const ACTION_KEYS = { h: 'hit', s: 'stand', d: 'double', p: 'split', r: 'surrender' }
const ACTION_BUTTONS = [
  { action: 'split', label: 'Split', key: 'P' },
  { action: 'double', label: 'Double', key: 'D' },
  { action: 'hit', label: 'Hit', key: 'H' },
  { action: 'stand', label: 'Stand', key: 'S' },
  { action: 'surrender', label: 'Surrender', key: 'R' },
]

// localStorage can throw (private windows, blocked storage): fall back quietly
function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback
  } catch {
    return fallback
  }
}
function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // not saved; the page still works
  }
}

const EMPTY_TABLE = { hands: [], dealer: [], results: null }

// Counts a number up or down to `value` over ~400ms
function useCountUp(value) {
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  useEffect(() => {
    if (value === null || from.current === null) {
      from.current = value
      setShown(value)
      return undefined
    }
    const start = performance.now()
    const a = from.current
    let raf = 0
    const step = (now) => {
      const t = Math.min(1, (now - start) / 400)
      setShown(Math.round(a + (value - a) * t))
      if (t < 1) raf = requestAnimationFrame(step)
      else from.current = value
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value])
  return shown
}

function Card({ card, index }) {
  const parsed = parseCard(card.code)
  const faceDown = !parsed
  const big = parsed && ['J', 'Q', 'K'].includes(parsed.rank) ? parsed.rank : parsed?.suit.symbol
  return (
    <li
      className={`bjt-card${faceDown ? ' is-down' : ''}${parsed?.suit.red ? ' is-red' : ''}`}
      style={{ '--i': index }}
      aria-label={cardName(card.code)}
    >
      <span className="bjt-card-inner">
        <span className="bjt-card-front" aria-hidden="true">
          {parsed && (
            <>
              <span className="bjt-corner">{parsed.rank}<br />{parsed.suit.symbol}</span>
              <span className={`bjt-pip${['J', 'Q', 'K'].includes(parsed.rank) ? ' is-face' : ''}`}>{big}</span>
              <span className="bjt-corner is-flipped">{parsed.rank}<br />{parsed.suit.symbol}</span>
            </>
          )}
        </span>
        <span className="bjt-card-back" aria-hidden="true" />
      </span>
    </li>
  )
}

function TotalBadge({ codes, blackjack }) {
  const label = totalLabel(codes, { blackjack })
  if (!label) return null
  const tone = label === 'BUST' ? ' is-bust' : label === 'BJ' ? ' is-bj' : ''
  return <span className={`bjt-total${tone}`}>{label}</span>
}

function ChipStack({ amounts, state }) {
  return (
    <div className={`bjt-stack${state ? ` is-${state}` : ''}`} aria-hidden="true">
      {amounts.slice(-12).map((value, i) => (
        <span key={i} className="bjt-stack-chip" style={{ '--chip': chipColor(value), '--n': i }} />
      ))}
    </div>
  )
}

export default function Blackjack() {
  const navigate = useNavigate()
  const { loggedIn, logout } = useAuth()
  const { refreshBalance } = useBalance()

  const [phase, setPhase] = useState('loading')
  const [round, setRound] = useState(null) // last reply's round, once its animation is done
  const [table, setTable] = useState(EMPTY_TABLE)
  const [balance, setBalance] = useState(null)
  const [busy, setBusy] = useState(false)
  const [chips, setChips] = useState([])
  const [lastBet, setLastBet] = useState(() => loadJSON(LAST_BET_KEY, { amount: 0 }).amount)
  const [say, setSay] = useState('')
  const [mood, setMood] = useState('neutral')
  const [dealing, setDealing] = useState(false)
  const [shuffling, setShuffling] = useState(false)
  const [discarding, setDiscarding] = useState(false)
  const [error, setError] = useState('')
  const [announce, setAnnounce] = useState('')
  const [prefs, setPrefs] = useState(() => loadJSON(PREFS_KEY, DEFAULT_PREFS))
  const [stats, setStats] = useState(() => loadJSON(STATS_KEY, EMPTY_STATS))
  const [showSettings, setShowSettings] = useState(false)
  const [player, setPlayer] = useState(null)
  const [stackState, setStackState] = useState('')

  const tableRef = useRef(EMPTY_TABLE)
  const busyRef = useRef(false)
  const nextId = useRef(1)
  const timers = useRef([])
  const prefsRef = useRef(prefs)
  useEffect(() => {
    prefsRef.current = prefs
  }, [prefs])

  const shownBalance = useCountUp(balance)
  const reducedMotion = typeof window !== 'undefined'
    && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  // ---------- small helpers ----------

  const sleep = (ms) => new Promise((resolve) => {
    const scale = reducedMotion ? 0.15 : prefsRef.current.fast ? 0.5 : 1
    timers.current.push(setTimeout(resolve, ms * scale))
  })
  const sound = (name) => playTableSound(name, prefsRef.current.sounds)
  const commit = (next) => {
    tableRef.current = next
    setTable(next)
  }
  const speak = (text, nextMood = 'neutral') => {
    setSay(text)
    setMood(nextMood)
  }
  const updatePrefs = (patch) => {
    setPrefs((p) => {
      const next = { ...p, ...patch }
      saveJSON(PREFS_KEY, next)
      return next
    })
  }

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  // speech bubbles fade after ~2s
  useEffect(() => {
    if (!say) return undefined
    const t = setTimeout(() => setSay(''), 2200)
    return () => clearTimeout(t)
  }, [say])

  // ---------- the animation from one reply to the next ----------

  // Moves the cards on the table to match `target` (a server round): deals
  // new player cards, flips the hole card, then deals the dealer's draws.
  async function animateTo(target) {
    const before = tableRef.current
    const pool = before.hands.flatMap((h) => h.cards)
    const used = new Set()
    // keep the cards already shown (a split moves one to the new hand)
    const kept = target.hands.map((hand) => hand.cards.map((code) => {
      const match = pool.find((c) => c.code === code && !used.has(c.id))
      if (match) used.add(match.id)
      return match ?? null
    }))
    let current = {
      hands: kept.map((cards) => ({ cards: cards.filter(Boolean) })),
      dealer: [...before.dealer],
      results: null,
    }
    commit(current)

    const newPlayer = []
    kept.forEach((cards, h) => cards.forEach((c, i) => {
      if (!c) newPlayer.push({ h, code: target.hands[h].cards[i] })
    }))
    const newDealer = target.dealer.cards.slice(current.dealer.length)

    const dealOne = async (where, code, pause) => {
      const card = { id: nextId.current++, code }
      current = where === 'dealer'
        ? { ...current, dealer: [...current.dealer, card] }
        : { ...current, hands: current.hands.map((hand, i) => (i === where ? { cards: [...hand.cards, card] } : hand)) }
      commit(current)
      setDealing(true)
      sound('deal')
      await sleep(pause)
      setDealing(false)
    }

    if (before.hands.length === 0) {
      // opening deal: player, dealer, player, dealer (face down)
      const order = [newPlayer[0], { d: newDealer[0] }, newPlayer[1], { d: newDealer[1] }]
      for (const step of order) {
        if (!step) continue
        if ('d' in step) await dealOne('dealer', step.d, 250)
        else await dealOne(step.h, step.code, 250)
      }
      newPlayer.splice(0, 2)
      newDealer.splice(0, 2)
    }
    for (const step of newPlayer) await dealOne(step.h, step.code, 250)

    // hole card turns over when the round ends
    const hole = current.dealer[1]
    if (hole && hole.code === '??' && target.dealer.cards[1] !== '??') {
      await sleep(250)
      current = { ...current, dealer: current.dealer.map((c, i) => (i === 1 ? { ...c, code: target.dealer.cards[1] } : c)) }
      commit(current)
      sound('flip')
      await sleep(500)
    }
    for (const code of newDealer) await dealOne('dealer', code, 600)

    commit({ ...current, results: target.phase === 'over' ? target.hands : null })
  }

  async function clearTable() {
    if (tableRef.current.hands.length === 0 && tableRef.current.dealer.length === 0) return
    setDiscarding(true)
    await sleep(450)
    setDiscarding(false)
    setStackState('')
    commit(EMPTY_TABLE)
  }

  // ---------- after a reply ----------

  function finishRound(target) {
    const reaction = dealerReaction(target)
    speak(reaction.say, reaction.mood)
    setAnnounce(`${reaction.say} Net ${signed(target.net)} coins.`)
    setStackState(target.net > 0 ? 'won' : target.net < 0 ? 'lost' : '')

    const results = target.hands.map((h) => h.result)
    sound(roundEndSound(target))

    setStats((s) => {
      const next = {
        hands: s.hands + target.hands.length,
        wins: s.wins + results.filter((r) => r === 'win' || r === 'blackjack').length,
        losses: s.losses + results.filter((r) => r === 'lose' || r === 'bust' || r === 'surrender').length,
        pushes: s.pushes + results.filter((r) => r === 'push').length,
        blackjacks: s.blackjacks + results.filter((r) => r === 'blackjack').length,
        biggestWin: Math.max(s.biggestWin, target.net),
        streak: target.net > 0 ? Math.max(s.streak, 0) + 1 : target.net < 0 ? Math.min(s.streak, 0) - 1 : s.streak,
      }
      saveJSON(STATS_KEY, next)
      return next
    })
  }

  function handleAuthError(err) {
    if (err.status === 401) {
      logout()
      navigate('/login', { replace: true })
      return true
    }
    return false
  }

  // Sends one action and animates the reply. Ignored while busy.
  async function act(action) {
    if (busyRef.current) return
    if (phase === 'over' && action !== 'deal') return
    busyRef.current = true
    setBusy(true)
    setError('')
    setShowSettings(false)

    const bet = sumChips(chips)
    try {
      if (action === 'deal') {
        speak('No more bets.')
        setAnnounce(`Bet ${formatCoins(bet)}. Dealing.`)
        setLastBet(bet)
        saveJSON(LAST_BET_KEY, { amount: bet })
        await clearTable()
      }
      const res = await blackjackAction(action, bet)
      // the bet comes off straight away; winnings show once the cards are out
      const showBalance = () => {
        setBalance(res.balance)
        refreshBalance()
      }
      if (res.balanceChange < 0) showBalance()

      if (res.shuffled) {
        setShuffling(true)
        sound('shuffle')
        await sleep(1100)
        setShuffling(false)
      }

      const before = round
      await animateTo(res.round)
      showBalance()
      setRound(res.round)
      if (action === 'deal') setChips([])

      // a split hand that bust while the round goes on
      const lastHand = before?.hands?.[before.activeHand]
      const nowHand = res.round.hands[before?.activeHand ?? -1]
      if (res.round.phase === 'player' && lastHand && nowHand?.status === 'bust') sound('bust')

      if (res.round.phase === 'insurance') {
        sound('insurance')
        speak('Insurance?')
        setAnnounce('The dealer shows an Ace. Insurance is offered.')
      } else if (res.round.phase === 'over') {
        finishRound(res.round)
      } else {
        const hand = res.round.hands[res.round.activeHand]
        // your turn starts, or play moves on to the next split hand
        if (before?.phase !== 'player' || before.activeHand !== res.round.activeHand) sound('turn')
        setAnnounce(`Your hand: ${totalLabel(hand.cards)}. Dealer shows ${totalLabel([res.round.dealer.cards[0]])}.`)
      }
      setPhase(res.round.phase === 'betting' ? 'betting' : res.round.phase)
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(friendlyError(err.message))
        // the server sends the real round with most errors: show it
        const real = err.data?.round
        if (real && real.phase !== 'betting') {
          setRound(real)
          setPhase(real.phase)
        } else if (action === 'deal') {
          setPhase('betting')
          speak('Place your bets!')
        }
        if (typeof err.data?.balance === 'number' && err.data.round) setBalance(err.data.balance)
      }
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  async function newHand() {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    await clearTable()
    setRound(null)
    setPhase('betting')
    speak('Place your bets!')
    busyRef.current = false
    setBusy(false)
  }

  // ---------- page open: load the saved table and the player ----------

  useEffect(() => {
    if (!loggedIn) return undefined
    let ignore = false
    blackjackAction('state')
      .then((res) => {
        if (ignore) return
        setBalance(res.balance)
        const r = res.round
        if (r.phase === 'insurance' || r.phase === 'player') {
          // a hand was left in progress: put it back on the table as it was
          commit({
            hands: r.hands.map((h) => ({ cards: h.cards.map((code) => ({ id: nextId.current++, code })) })),
            dealer: r.dealer.cards.map((code) => ({ id: nextId.current++, code })),
            results: null,
          })
          setRound(r)
          setPhase(r.phase)
          speak(r.phase === 'insurance' ? 'Insurance?' : 'Your move.')
        } else {
          setPhase('betting')
          speak('Place your bets!')
        }
      })
      .catch((err) => {
        if (ignore || handleAuthError(err)) return
        setError(friendlyError(err.message))
        setPhase('betting')
      })
    getProfile()
      .then((res) => { if (!ignore) setPlayer(res.profile) })
      .catch(() => {})
    return () => { ignore = true }
    // run once when the page opens
  }, [])

  // after a round, go back to betting on its own (setting)
  useEffect(() => {
    if (phase !== 'over' || !prefs.autoNext) return undefined
    const t = setTimeout(newHand, 2600)
    return () => clearTimeout(t)
  }, [phase, prefs.autoNext])

  // optional turn timer: stand when it runs out
  const active = round?.hands?.[round.activeHand]
  const turnKey = phase === 'player' && active ? `${round.activeHand}-${active.cards.length}-${round.hands.length}` : ''
  useEffect(() => {
    if (!prefs.timer || !turnKey) return undefined
    const t = setTimeout(() => act('stand'), TURN_SECONDS * 1000)
    // a tick each second for the last 5 seconds
    const ticks = [5, 4, 3, 2, 1].map((left) => setTimeout(() => sound('tick'), (TURN_SECONDS - left) * 1000))
    return () => {
      clearTimeout(t)
      ticks.forEach(clearTimeout)
    }
  }, [turnKey, prefs.timer])

  // ---------- betting ----------

  const bet = sumChips(chips)
  const available = balance === null ? 0 : balance - bet

  function addChip(value) {
    if (busy || phase !== 'betting' || value > available) return
    setChips((c) => [...c, value])
    sound('chip')
  }
  function rebet(times) {
    const amount = lastBet * times
    if (busy || phase !== 'betting' || !amount || balance === null || amount > balance) return
    setChips(chipsFor(amount))
    sound('chip')
  }

  // ---------- keyboard ----------

  useEffect(() => {
    function onKey(e) {
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select')) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const key = e.key.toLowerCase()
      if (phase === 'player' && ACTION_KEYS[key] && round?.actions.includes(ACTION_KEYS[key])) {
        e.preventDefault()
        act(ACTION_KEYS[key])
      } else if ((key === ' ' || key === 'enter') && phase === 'betting' && bet >= MIN_BET) {
        if (e.target instanceof HTMLElement && e.target.closest('button')) return
        e.preventDefault()
        act('deal')
      } else if ((key === ' ' || key === 'enter') && phase === 'over') {
        if (e.target instanceof HTMLElement && e.target.closest('button')) return
        e.preventDefault()
        newHand()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!loggedIn) return <Navigate to="/login" replace />

  // ---------- drawing ----------

  const roundBets = round && phase !== 'betting' ? round.hands.flatMap((h) => chipsFor(h.bet)) : []
  const stackChips = phase === 'betting' ? chips : roundBets
  const stackTotal = phase === 'betting' ? bet : (round?.hands.reduce((a, h) => a + h.bet, 0) ?? 0)
  const outOfChips = phase === 'betting' && balance !== null && balance < MIN_BET && bet === 0 && !busy
  const canAct = (action) => phase === 'player' && !busy && round?.actions.includes(action)
  const insuranceCost = round ? Math.floor(round.bet / 2) : 0
  const results = table.results
  const dealerCodes = table.dealer.map((c) => c.code)

  return (
    <div id="bj_page" className={`bjt-page felt-${prefs.felt}${prefs.fast ? ' is-fast' : ''}`}>
      <div className="bjt-inner">
        <div className="bjt-titlerow">
          <button type="button" id="bj_back_button" className="bjt-back" onClick={() => navigate(LOBBY)} aria-label="Back to Home">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M19 12H5M11 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <h1 id="bj_heading" className="bjt-heading">Blackjack</h1>
          <HowToPlayButton gameId="blackjack" />
        </div>

        {/* the dealer stands behind the table: the rail hides her waist, her hands rest on the felt */}
        <div className="bjt-dealer-stand">
          <BlackjackDealer mood={mood} dealing={dealing} say={say} />
        </div>

        <div className="bjt-rail">
          <section className={`bjt-felt${discarding ? ' is-discarding' : ''}`} aria-label="Blackjack table">
            <svg className="bjt-print" viewBox="0 0 1000 420" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
              <path id="bjt_arc1" d="M170 150 Q500 250 830 150" fill="none" />
              <path id="bjt_arc2" d="M220 190 Q500 284 780 190" fill="none" />
              <path id="bjt_arc3" d="M300 222 Q500 306 700 222" fill="none" />
              <path d="M90 115 Q500 240 910 115" fill="none" className="bjt-print-line" />
              <text className="bjt-print-big"><textPath href="#bjt_arc1" startOffset="50%" textAnchor="middle">BLACKJACK PAYS 3 TO 2</textPath></text>
              <text className="bjt-print-mid"><textPath href="#bjt_arc2" startOffset="50%" textAnchor="middle">Dealer must draw to 16 and stand on all 17s</textPath></text>
              <text className="bjt-print-small"><textPath href="#bjt_arc3" startOffset="50%" textAnchor="middle">Insurance pays 2 to 1</textPath></text>
            </svg>

            <div className="bjt-discard" aria-hidden="true" />
            <div className="bjt-shoe" aria-hidden="true"><span /></div>

            <button
              type="button"
              id="bj_settings_button"
              className="bjt-gear"
              aria-label="Table settings"
              aria-expanded={showSettings}
              onClick={() => setShowSettings((v) => !v)}
            >
              ⚙
            </button>
            {showSettings && (
              <div id="bj_settings" className="bjt-settings" role="dialog" aria-label="Table settings">
                <label><input type="checkbox" checked={prefs.sounds} onChange={(e) => updatePrefs({ sounds: e.target.checked })} /> Table sounds</label>
                <label><input type="checkbox" checked={prefs.fast} onChange={(e) => updatePrefs({ fast: e.target.checked })} /> Fast animations</label>
                <label><input type="checkbox" checked={prefs.timer} onChange={(e) => updatePrefs({ timer: e.target.checked })} /> {TURN_SECONDS}s turn timer</label>
                <label><input type="checkbox" checked={prefs.autoNext} onChange={(e) => updatePrefs({ autoNext: e.target.checked })} /> Next hand by itself</label>
                <fieldset>
                  <legend>Felt</legend>
                  {['green', 'blue', 'red'].map((felt) => (
                    <button key={felt} type="button" className={`bjt-swatch felt-${felt}`} aria-pressed={prefs.felt === felt} aria-label={`${felt} felt`} onClick={() => updatePrefs({ felt })} />
                  ))}
                </fieldset>
                <p className="bjt-settings-note">Your picture comes from your <Link to="/profile">Profile</Link>.</p>
              </div>
            )}

            <div className="bjt-dealer-zone">
              <div className="bjt-hand-row">
                <TotalBadge codes={dealerCodes} blackjack={Boolean(results) && round?.dealer.blackjack} />
                <ul id="bj_dealer_hand" className="bjt-cards is-dealer" aria-label="Dealer's cards">
                  {table.dealer.map((card, i) => <Card key={card.id} card={card} index={i} />)}
                </ul>
              </div>
            </div>

            <div className="bjt-player-zone">
              {table.hands.map((hand, h) => {
                const codes = hand.cards.map((c) => c.code)
                const isActive = phase === 'player' && round?.activeHand === h && table.hands.length > 1
                const tag = results?.[h] ? resultTag(results[h]) : null
                return (
                  <div key={h} className={`bjt-hand${isActive ? ' is-active' : ''}`} id={`bj_player_hand_${h}`}>
                    {isActive && <span className="bjt-arrow" aria-hidden="true">▼</span>}
                    <div className="bjt-hand-row">
                      <TotalBadge codes={codes} blackjack={results?.[h]?.result === 'blackjack'} />
                      <ul className="bjt-cards" aria-label={`Your hand${table.hands.length > 1 ? ` ${h + 1}` : ''}`}>
                        {hand.cards.map((card, i) => <Card key={card.id} card={card} index={i} />)}
                      </ul>
                    </div>
                    {tag && <span className={`bjt-tag is-${tag.tone}`}>{tag.text}</span>}
                    {round?.hands[h]?.doubled && <span className="bjt-doubled">DOUBLED</span>}
                  </div>
                )
              })}
            </div>

            <div className="bjt-circle" aria-label={stackTotal ? `Bet ${formatCoins(stackTotal)}` : 'No bet'}>
              <ChipStack amounts={stackChips} state={stackState} />
              {stackTotal > 0 && <span className="bjt-circle-amount">{formatCoins(stackTotal)}</span>}
            </div>

            {shuffling && <div className="bjt-shuffling" role="status">Shuffling…</div>}

            {phase === 'insurance' && !busy && round && (
              <div id="bj_insurance" className="bjt-banner" role="dialog" aria-label="Insurance">
                {round.actions.includes('even_money') ? (
                  <>
                    <p>You have Blackjack and the dealer shows an Ace. Take even money?</p>
                    <button type="button" className="bjt-btn is-gold" onClick={() => act('even_money')}>Even money (+{formatCoins(round.bet)})</button>
                  </>
                ) : (
                  <>
                    <p>The dealer shows an Ace. Insurance?</p>
                    <button type="button" className="bjt-btn is-gold" disabled={!round.actions.includes('insurance')} onClick={() => act('insurance')}>
                      Insurance ({formatCoins(insuranceCost)})
                    </button>
                  </>
                )}
                <button type="button" className="bjt-btn" onClick={() => act('no_insurance')}>No thanks</button>
              </div>
            )}
          </section>

          <div className="bjt-bottom">
            <div className="bjt-plate">
              <div className={`bjt-avatar${prefs.timer && turnKey ? ' has-timer' : ''}`} key={turnKey || 'idle'} style={{ '--turn': `${TURN_SECONDS}s` }}>
                <Avatar user={{ username: player?.username || 'You', avatarUrl: player?.avatar ? import.meta.env.BASE_URL + player.avatar : '' }} size={52} />
              </div>
              <div>
                <span className="bjt-name">{player?.username || 'You'}</span>
                <span id="bj_balance" className="bjt-balance">🪙 {shownBalance === null ? '…' : formatCoins(shownBalance)}</span>
              </div>
            </div>

            {(phase === 'betting' || phase === 'loading') && (
              <div className="bjt-betting">
                <div className="bjt-tray" role="group" aria-label="Chips">
                  {CHIPS.map((chip) => (
                    <button
                      key={chip.value}
                      type="button"
                      className="bjt-chip"
                      style={{ '--chip': chip.color }}
                      disabled={busy || phase !== 'betting' || chip.value > available}
                      onClick={() => addChip(chip.value)}
                      aria-label={`Add ${chip.label} chip`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
                <div className="bjt-bet-buttons">
                  <button type="button" className="bjt-btn" disabled={busy || !chips.length} onClick={() => { setChips([]); sound('clear') }}>Clear</button>
                  <button type="button" className="bjt-btn" disabled={busy || !chips.length} onClick={() => { setChips((c) => c.slice(0, -1)); sound('clear') }}>Undo</button>
                  <button type="button" className="bjt-btn" disabled={busy || !lastBet || balance === null || lastBet > balance} onClick={() => rebet(1)}>Rebet</button>
                  <button type="button" className="bjt-btn" disabled={busy || !lastBet || balance === null || lastBet * 2 > balance} onClick={() => rebet(2)}>Rebet x2</button>
                  <button type="button" id="bj_deal_button" className="bjt-deal" disabled={busy || bet < MIN_BET} onClick={() => act('deal')}>
                    Deal <kbd>Space</kbd>
                  </button>
                </div>
              </div>
            )}

            {phase === 'player' && (
              <div className="bjt-actions">
                <p className="bjt-turn">Your Turn{round?.hands.length > 1 ? ` · Hand ${round.activeHand + 1} of ${round.hands.length}` : ''}</p>
                <div className="bjt-action-row">
                  {ACTION_BUTTONS.map((b) => (
                    <button
                      key={b.action}
                      type="button"
                      id={`bj_${b.action}_button`}
                      className="bjt-action"
                      disabled={!canAct(b.action)}
                      onClick={() => act(b.action)}
                    >
                      {b.label} <kbd>{b.key}</kbd>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {phase === 'insurance' && <p className="bjt-turn">Answer the insurance question on the table.</p>}

            {phase === 'over' && (
              <div className="bjt-over">
                <p className={`bjt-net${round?.net > 0 ? ' is-up' : round?.net < 0 ? ' is-down' : ''}`}>Net: {signed(round?.net ?? 0)}</p>
                <button type="button" id="bj_new_hand_button" className="bjt-deal" disabled={busy} onClick={newHand}>New Hand</button>
              </div>
            )}
          </div>
        </div>

        {error && <p id="bj_error" className="bjt-error" role="alert">{error}</p>}

        <details className="bjt-stats">
          <summary>Your table stats</summary>
          <dl>
            <div><dt>Hands played</dt><dd>{stats.hands}</dd></div>
            <div><dt>Wins</dt><dd>{stats.wins}</dd></div>
            <div><dt>Losses</dt><dd>{stats.losses}</dd></div>
            <div><dt>Pushes</dt><dd>{stats.pushes}</dd></div>
            <div><dt>Blackjacks</dt><dd>{stats.blackjacks}</dd></div>
            <div><dt>Biggest win</dt><dd>{formatCoins(stats.biggestWin)}</dd></div>
            <div><dt>Streak</dt><dd>{stats.streak > 0 ? `${stats.streak} won` : stats.streak < 0 ? `${-stats.streak} lost` : '-'}</dd></div>
          </dl>
          <button type="button" className="bjt-btn" onClick={() => { setStats(EMPTY_STATS); saveJSON(STATS_KEY, EMPTY_STATS) }}>Reset</button>
        </details>

        <p className="bjt-sr" aria-live="polite">{announce}</p>

        {outOfChips && (
          <div className="bjt-modal-backdrop">
            <div id="bj_out_of_chips" className="bjt-modal" role="dialog" aria-modal="true" aria-labelledby="bj_ooc_title">
              <h2 id="bj_ooc_title">Out of chips</h2>
              <p>You need at least {formatCoins(MIN_BET)} coins to play. Spin the Daily Bonus on Home for free coins.</p>
              <button type="button" className="bjt-deal" onClick={() => navigate(LOBBY)}>Go to Home</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
