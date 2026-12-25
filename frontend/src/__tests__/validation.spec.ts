import { describe, expect, it } from 'vitest'
import { validateLogin, validateMenuItem, validateRegister } from '@/utils/validation'

describe('validateLogin', () => {
  it('accepts a valid email and a password of 8 characters', () => {
    expect(validateLogin('sokha@example.com', '12345678')).toEqual({})
  })

  it('asks for both fields when empty', () => {
    const errors = validateLogin('', '')
    expect(errors.email).toBe('Email is required.')
    expect(errors.password).toBe('Password is required.')
  })

  it('rejects a bad email and a short password', () => {
    const errors = validateLogin('not-an-email', '1234567')
    expect(errors.email).toContain('valid email')
    expect(errors.password).toContain('at least 8')
  })
})

describe('validateRegister', () => {
  it('accepts a valid name, email and password', () => {
    expect(validateRegister('Sokha', 'sokha@example.com', '12345678')).toEqual({})
  })

  it('reports every broken field', () => {
    const errors = validateRegister(' ', 'nope', 'short')
    expect(errors.name).toBe('Name is required.')
    expect(errors.email).toContain('valid email')
    expect(errors.password).toContain('at least 8')
  })
})

describe('validateMenuItem', () => {
  const ok = { name: 'Lort cha', description: '', price: '4.50', categoryId: 2 }

  it('accepts a valid item', () => {
    expect(validateMenuItem(ok)).toEqual({})
  })

  it('reports each broken field', () => {
    const errors = validateMenuItem({ name: ' ', description: 'x'.repeat(501), price: '', categoryId: null })
    expect(errors.name).toBe('Name is required.')
    expect(errors.description).toContain('500')
    expect(errors.price).toBe('Price is required.')
    expect(errors.categoryId).toBe('Choose a category.')
  })

  it('refuses a price with 3 decimals, a negative price, and a price that is too high', () => {
    expect(validateMenuItem({ ...ok, price: '1.999' }).price).toContain('2 decimals')
    expect(validateMenuItem({ ...ok, price: '-3' }).price).toContain('2 decimals')
    expect(validateMenuItem({ ...ok, price: '1001' }).price).toContain('between')
    expect(validateMenuItem({ ...ok, price: '0' }).price).toContain('between')
  })
})
