// Ranking items by pairwise comparison. Ratings use Glicko-1: Elo plus a rating deviation (RD)
// that shrinks as an item is compared, which gives each rating a confidence interval.

export type Outcome = 'a' | 'b' | 'tie'

export interface Match {
  a: string
  b: string
  outcome: Outcome
}

export interface Standing {
  item: string
  rating: number
  /** Rating deviation: the rating is within ±1.96·rd with about 95% confidence. */
  rd: number
  wins: number
  losses: number
  ties: number
}

export const initialRating = 1500
export const initialRd = 350
// Keeps ratings able to move a little even after many comparisons.
const minRd = 30
const q = Math.log(10) / 400

const g = (rd: number) => 1 / Math.sqrt(1 + (3 * q * q * rd * rd) / (Math.PI * Math.PI))

/** The chance that a player rated `rating` beats one rated `opponent` with deviation `opponentRd`. */
export function expectedScore(rating: number, opponent: number, opponentRd: number): number {
  return 1 / (1 + 10 ** ((-g(opponentRd) * (rating - opponent)) / 400))
}

function update(player: Standing, opponent: Standing, score: number): { rating: number; rd: number } {
  const gj = g(opponent.rd)
  const e = expectedScore(player.rating, opponent.rating, opponent.rd)
  const dSquaredInverse = q * q * gj * gj * e * (1 - e)
  const precision = 1 / (player.rd * player.rd) + dSquaredInverse
  return {
    rating: player.rating + (q / precision) * gj * (score - e),
    rd: Math.max(minRd, Math.sqrt(1 / precision)),
  }
}

/** One item per line, trimmed, without empty lines or repeats. */
export function parseItems(text: string): { items: string[]; duplicates: number } {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  const items = [...new Set(lines)]
  return { items, duplicates: lines.length - items.length }
}

/** Standings after replaying `matches` in order. Matches naming an unknown item are ignored. */
export function computeStandings(items: string[], matches: Match[]): Map<string, Standing> {
  const standings = new Map<string, Standing>(
    items.map((item) => [item, { item, rating: initialRating, rd: initialRd, wins: 0, losses: 0, ties: 0 }]),
  )
  for (const match of matches) {
    const a = standings.get(match.a)
    const b = standings.get(match.b)
    if (!a || !b || a === b) continue
    const scoreA = match.outcome === 'a' ? 1 : match.outcome === 'b' ? 0 : 0.5
    const newA = update(a, b, scoreA)
    const newB = update(b, a, 1 - scoreA)
    Object.assign(a, newA)
    Object.assign(b, newB)
    if (match.outcome === 'tie') {
      a.ties++
      b.ties++
    } else {
      const [winner, loser] = match.outcome === 'a' ? [a, b] : [b, a]
      winner.wins++
      loser.losses++
    }
  }
  return standings
}

/** Best first. Equal ratings keep the order the items were entered in. */
export function ranking(items: string[], matches: Match[]): Standing[] {
  return [...computeStandings(items, matches).values()].sort((x, y) => y.rating - x.rating)
}

const samePair = (x: Match | { a: string; b: string } | undefined, a: string, b: string) =>
  !!x && ((x.a === a && x.b === b) || (x.a === b && x.b === a))

/**
 * The next two items to compare: the pair whose result would teach the most, which is two
 * uncertain items whose ratings are close. A little randomness keeps it from repeating itself,
 * and the `avoid` pair (by default the previous one) is not offered when there is another.
 */
export function nextPair(
  items: string[],
  matches: Match[],
  random: () => number = Math.random,
  avoid: { a: string; b: string } | undefined = matches.at(-1),
): [string, string] | undefined {
  if (items.length < 2) return undefined
  const standings = computeStandings(items, matches)
  const last = avoid
  const value = (a: Standing, b: Standing) => {
    const p = expectedScore(a.rating, b.rating, b.rd)
    return (a.rd * a.rd + b.rd * b.rd) * p * (1 - p) * (0.75 + 0.5 * random())
  }

  let best: [Standing, Standing] | undefined
  let bestValue = -1
  const consider = (a: Standing, b: Standing) => {
    if (items.length > 2 && samePair(last, a.item, b.item)) return
    const v = value(a, b)
    if (v > bestValue) {
      best = [a, b]
      bestValue = v
    }
  }

  const list = [...standings.values()]
  const pairCount = (list.length * (list.length - 1)) / 2
  if (pairCount <= 5000) {
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) consider(list[i], list[j])
  } else {
    for (let n = 0; n < 5000; n++) {
      const i = Math.floor(random() * list.length)
      const j = Math.floor(random() * (list.length - 1))
      consider(list[i], list[j >= i ? j + 1 : j])
    }
  }
  if (!best) return undefined
  const [a, b] = best
  return random() < 0.5 ? [a.item, b.item] : [b.item, a.item]
}

/** The 95% confidence margin of a rating, in rating points. */
export const margin = (rd: number) => 1.96 * rd
