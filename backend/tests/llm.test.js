import { afterEach, describe, expect, it, vi } from 'vitest'
import { generateGroqText, generateText } from '../src/services/llm.js'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('generateText', () => {
  it('sends a low-temperature request to the configured Gemini model', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-key')
    vi.stubEnv('GEMINI_MODEL', 'gemini-test')
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: 'ALLOW' }] } }],
      }),
    })
    vi.stubGlobal('fetch', fetchMock)

    await expect(generateText('Classify this message')).resolves.toBe('ALLOW')

    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toContain('/models/gemini-test:generateContent')
    expect(options.headers['x-goog-api-key']).toBe('test-key')
    expect(JSON.parse(options.body).generationConfig.temperature).toBe(0)
    expect(JSON.parse(options.body).generationConfig.maxOutputTokens).toBe(128)
  })

  it('sends commentary requests to Groq', async () => {
    vi.stubEnv('GROQ_API_KEY', 'test-key')
    vi.stubEnv('GROQ_MODEL', 'groq-test')
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: 'One short line.' } }],
      }),
    })
    vi.stubGlobal('fetch', fetchMock)

    await expect(generateGroqText('Comment on this ball')).resolves.toBe(
      'One short line.',
    )

    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toContain('api.groq.com')
    expect(options.headers.Authorization).toBe('Bearer test-key')
    expect(JSON.parse(options.body).model).toBe('groq-test')
    expect(JSON.parse(options.body)).toMatchObject({
      reasoning_effort: 'low',
      reasoning_format: 'hidden',
      max_completion_tokens: 256,
    })
  })

  it('reports when Groq returns an empty completion', async () => {
    vi.stubEnv('GROQ_API_KEY', 'test-key')
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: '' }, finish_reason: 'length' }],
        }),
      }),
    )

    await expect(generateGroqText('Comment on this ball')).rejects.toThrow(
      'Groq returned no text (finish reason: length)',
    )
  })

  it('throws when the request times out', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-key')
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url, { signal }) =>
          new Promise((resolve, reject) => {
            signal.addEventListener('abort', () => reject(new Error('aborted')))
          }),
      ),
    )

    await expect(generateText('Classify this message', { timeoutMs: 5 })).rejects
      .toThrow('Gemini request timed out')
  })
})
