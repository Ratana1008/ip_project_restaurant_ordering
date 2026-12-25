import { describe, expect, it } from 'vitest'
import { toQueryString } from '@/api/query'

describe('toQueryString', () => {
  it('joins the values in order', () => {
    expect(toQueryString({ q: 'fish', page: 2 })).toBe('?q=fish&page=2')
  })

  it('leaves out empty, null and undefined values', () => {
    expect(toQueryString({ q: '', categoryId: null, status: undefined, page: 1 })).toBe('?page=1')
  })

  it('gives an empty string when there is nothing to send', () => {
    expect(toQueryString({})).toBe('')
  })

  it('encodes special characters', () => {
    expect(toQueryString({ q: 'rice & fish' })).toBe('?q=rice+%26+fish')
  })
})
