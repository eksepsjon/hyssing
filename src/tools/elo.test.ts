import { describe, expect, it } from 'vitest'
import { seededRandom } from './lines'
import { computeStandings, expectedScore, initialRating, initialRd, nextPair, parseItems, ranking, type Match } from './elo'

describe('elo', () => {
  it('parses one item per line, trimmed, without empties or repeats', () => {
    expect(parseItems(' a \n\nb\r\na\n')).toEqual({ items: ['a', 'b'], duplicates: 1 })
  })

  it('starts everyone equal', () => {
    const standings = computeStandings(['a', 'b'], [])
    expect(standings.get('a')).toEqual({ item: 'a', rating: initialRating, rd: initialRd, wins: 0, losses: 0, ties: 0 })
    expect(expectedScore(1500, 1500, 350)).toBeCloseTo(0.5)
  })

  it('moves the winner up and the loser down, and grows more certain', () => {
    const standings = computeStandings(['a', 'b'], [{ a: 'a', b: 'b', outcome: 'b' }])
    const a = standings.get('a')!
    const b = standings.get('b')!
    expect(b.rating).toBeGreaterThan(initialRating)
    expect(a.rating).toBeLessThan(initialRating)
    expect(a.rating + b.rating).toBeCloseTo(2 * initialRating)
    expect(a.rd).toBeLessThan(initialRd)
    expect([a.wins, a.losses, b.wins, b.losses]).toEqual([0, 1, 1, 0])
  })

  it('leaves equal ratings equal after a tie', () => {
    const standings = computeStandings(['a', 'b'], [{ a: 'a', b: 'b', outcome: 'tie' }])
    expect(standings.get('a')!.rating).toBeCloseTo(initialRating)
    expect(standings.get('a')!.ties).toBe(1)
  })

  it('ignores matches with items that are gone', () => {
    const standings = computeStandings(['a', 'b'], [{ a: 'a', b: 'c', outcome: 'a' }])
    expect(standings.get('a')!.wins).toBe(0)
  })

  it('finds a consistent order', () => {
    const truth = ['e', 'd', 'c', 'b', 'a']
    const items = ['a', 'b', 'c', 'd', 'e']
    const random = seededRandom('1')
    const matches: Match[] = []
    for (let n = 0; n < 60; n++) {
      const [a, b] = nextPair(items, matches, random)!
      matches.push({ a, b, outcome: truth.indexOf(a) < truth.indexOf(b) ? 'a' : 'b' })
    }
    expect(ranking(items, matches).map((s) => s.item)).toEqual(truth)
  })

  it('does not offer the same pair twice in a row when there is a choice', () => {
    const items = ['a', 'b', 'c']
    const matches: Match[] = [{ a: 'a', b: 'b', outcome: 'a' }]
    for (let seed = 0; seed < 20; seed++) {
      const pair = nextPair(items, matches, seededRandom(String(seed)))!
      expect(pair.slice().sort()).not.toEqual(['a', 'b'])
    }
    expect(nextPair(['a'], [])).toBeUndefined()
    expect(nextPair(['a', 'b'], matches)?.slice().sort()).toEqual(['a', 'b'])
  })
})
