const requestJson = async (url, options, timeoutMs, provider) => {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(url, { ...options, signal: controller.signal })
    if (!response.ok) {
      throw new Error(`${provider} request failed (${response.status})`)
    }
    return await response.json()
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error(`${provider} request timed out`)
    }
    throw error
  } finally {
    clearTimeout(timeout)
  }
}

export const generateText = async (
  prompt,
  { timeoutMs = 4000, maxOutputTokens = 128 } = {},
) => {
  const apiKey = process.env.GEMINI_API_KEY
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'
  if (!apiKey) throw new Error('GEMINI_API_KEY is required')

  const data = await requestJson(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0, maxOutputTokens },
      }),
    },
    timeoutMs,
    'Gemini',
  )
  const text = data.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || '')
    .join('')
    .trim()
  if (!text) throw new Error('Gemini returned no text')

  return text
}

export const generateGroqText = async (prompt, { timeoutMs = 3000 } = {}) => {
  const apiKey = process.env.GROQ_API_KEY
  const model = process.env.GROQ_MODEL || 'openai/gpt-oss-20b'
  if (!apiKey) throw new Error('GROQ_API_KEY is required')

  const data = await requestJson(
    'https://api.groq.com/openai/v1/chat/completions',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.2,
        reasoning_effort: 'low',
        include_reasoning: false,
        max_completion_tokens: 256,
      }),
    },
    timeoutMs,
    'Groq',
  )
  const choice = data.choices?.[0]
  const content = choice?.message?.content
  const text = typeof content === 'string' ? content.trim() : ''
  console.log(text, "response from groq")
  if (!text) {
    throw new Error(
      `Groq returned no text (finish reason: ${choice?.finish_reason || 'unknown'})`,
    )
  }

  return text
}
