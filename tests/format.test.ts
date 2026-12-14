import { describe, expect, it } from 'vitest'
import type { TokenUsageInfo } from '@opencode/client'
import {
  addTokens,
  emptyTokens,
  firstLine,
  formatCost,
  formatDuration,
  formatTokens,
  headlineTokens,
  tokenBreakdown,
  tokenTotal,
} from '../src/core/format'

const usage = (input: number, output: number, reasoning: number, read: number, write: number): TokenUsageInfo => ({
  input,
  output,
  reasoning,
  cache: { read, write },
})

describe('token accounting', () => {
  it('starts with all five fields at zero', () => {
    expect(emptyTokens()).toEqual({ input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } })
    expect(emptyTokens().cache).not.toBe(emptyTokens().cache)
  })

  it('totals input, output, reasoning, cache read and cache write', () => {
    expect(tokenTotal(undefined)).toBe(0)
    expect(tokenTotal(usage(1, 2, 3, 4, 5))).toBe(15)
    expect(tokenTotal(emptyTokens())).toBe(0)
  })

  it('headlines input, output and reasoning only, leaving cache out', () => {
    expect(headlineTokens(undefined)).toBe(0)
    expect(headlineTokens(usage(1, 2, 3, 4, 5))).toBe(6)
    expect(headlineTokens(usage(100, 20, 5, 200, 0))).toBe(125)
    expect(headlineTokens(emptyTokens())).toBe(0)
  })

  it('adds every field without mutating either input', () => {
    const a = usage(1, 2, 3, 4, 5)
    const b = usage(10, 20, 30, 40, 50)
    const sum = addTokens(a, b)
    expect(sum).toEqual(usage(11, 22, 33, 44, 55))
    expect(sum.cache).not.toBe(a.cache)
    expect(sum.cache).not.toBe(b.cache)
    expect(a).toEqual(usage(1, 2, 3, 4, 5))
    expect(b).toEqual(usage(10, 20, 30, 40, 50))
  })

  it('breaks usage down in display order', () => {
    expect(tokenBreakdown(usage(1, 2, 3, 4, 5))).toEqual([
      { label: 'input', value: 1 },
      { label: 'output', value: 2 },
      { label: 'reasoning', value: 3 },
      { label: 'cache read', value: 4 },
      { label: 'cache write', value: 5 },
    ])
  })
})

describe('formatTokens', () => {
  it.each([
    [Number.NaN, '0'],
    [Number.POSITIVE_INFINITY, '0'],
    [Number.NEGATIVE_INFINITY, '0'],
    [0, '0'],
    [-10, '0'],
    [1, '1'],
    [999, '999'],
    [12.4, '12'],
    [12.5, '13'],
    [1000, '1k'],
    [1500, '1.5k'],
    [9999, '10k'],
    [10_000, '10k'],
    [12_345, '12k'],
    [999_000, '999k'],
    [999_499, '999k'],
    [999_500, '1M'],
    [999_949, '1M'],
    [999_999, '1M'],
    [1_000_000, '1M'],
    [1_500_000, '1.5M'],
    [2_050_000, '2.05M'],
    [9_999_999, '10M'],
    [10_000_000, '10M'],
    [12_345_678, '12.3M'],
  ])('formats %s as %s', (value, expected) => {
    expect(formatTokens(value)).toBe(expected)
  })
})

describe('formatCost', () => {
  it.each([
    [Number.NaN, '$0.00'],
    [Number.POSITIVE_INFINITY, '$0.00'],
    [0, '$0.00'],
    [-1, '$0.00'],
    [0.0001, '$0.0001'],
    [0.001, '$0.0010'],
    [0.0099, '$0.0099'],
    [0.01, '$0.010'],
    [0.1, '$0.100'],
    [0.999, '$0.999'],
    [1, '$1.00'],
    [1.5, '$1.50'],
    [12.345, '$12.35'],
  ])('formats %s as %s', (value, expected) => {
    expect(formatCost(value)).toBe(expected)
  })
})

describe('formatDuration', () => {
  it.each([
    [Number.NaN, '0s'],
    [Number.POSITIVE_INFINITY, '0s'],
    [Number.NEGATIVE_INFINITY, '0s'],
    [-100, '0s'],
    [0, '0s'],
    [999, '0s'],
    [1000, '1s'],
    [59_000, '59s'],
    [60_000, '1m 0s'],
    [61_000, '1m 1s'],
    [3_599_000, '59m 59s'],
    [3_600_000, '1h 0m'],
    [3_661_000, '1h 1m'],
    [7_200_000, '2h 0m'],
  ])('formats %sms as %s', (value, expected) => {
    expect(formatDuration(value)).toBe(expected)
  })
})
describe('firstLine', () => {
  it('returns undefined for missing or blank text', () => {
    expect(firstLine(undefined)).toBeUndefined()
    expect(firstLine('')).toBeUndefined()
    expect(firstLine('  \n\t\n ')).toBeUndefined()
  })

  it('keeps the first non-empty line, trimmed, with whitespace collapsed', () => {
    expect(firstLine('\n  Rate   limited:\ttry later  \nstack trace')).toBe('Rate limited: try later')
    expect(firstLine('one\r\ntwo')).toBe('one')
  })

  it('caps long lines with an ellipsis within the limit', () => {
    const line = firstLine('a'.repeat(50), 10)
    expect(line).toBe(`${'a'.repeat(9)}…`)
    expect(line).toHaveLength(10)
    expect(firstLine('short', 10)).toBe('short')
  })
})
