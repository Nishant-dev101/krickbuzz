import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../src/services/llm.js', () => ({
  generateText: vi.fn(),
}))

import { generateText } from '../src/services/llm.js'
import { moderate } from '../src/services/moderation.js'

describe('moderate', () => {
  beforeEach(() => {
    vi.mocked(generateText).mockReset()
  })

  it('blocks abusive words despite punctuation', async () => {
    await expect(moderate('f.u.c.k!')).resolves.toEqual({
      allowed: false,
      reason: 'blocklist',
    })
    expect(generateText).not.toHaveBeenCalled()
  })

  it('blocks profanity inflections used in an exclamation', async () => {
    await expect(moderate('That was fucking hell')).resolves.toEqual({
      allowed: false,
      reason: 'blocklist',
    })
    expect(generateText).not.toHaveBeenCalled()
  })

  it('uses the LLM decision with a three-second timeout', async () => {
    vi.mocked(generateText).mockResolvedValue('BLOCK')

    await expect(moderate('That was unfair')).resolves.toEqual({
      allowed: false,
      reason: 'llm',
    })
    expect(generateText).toHaveBeenCalledWith(expect.any(String), {
      timeoutMs: 3000,
      maxOutputTokens: 5,
    })
    expect(generateText.mock.calls[0][0]).toContain(
      'BLOCK messages containing profanity or vulgar language',
    )
  })

  it('allows messages approved by the LLM', async () => {
    vi.mocked(generateText).mockResolvedValue('ALLOW')

    await expect(moderate('Good over')).resolves.toEqual({
      allowed: true,
      reason: null,
    })
  })

  it('fails closed when the LLM fails or returns an invalid response', async () => {
    vi.mocked(generateText).mockRejectedValueOnce(new Error('timeout'))
    await expect(moderate('Good over')).resolves.toEqual({
      allowed: false,
      reason: 'moderation-unavailable',
    })

    vi.mocked(generateText).mockResolvedValueOnce('Maybe')
    await expect(moderate('Great shot')).resolves.toEqual({
      allowed: false,
      reason: 'invalid-response',
    })
  })
})
