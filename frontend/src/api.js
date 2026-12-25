const API = import.meta.env.VITE_API_URL || 'http://localhost:5000'

export const apiRequest = async (path, { body, ...options } = {}) => {
  const headers = new Headers(options.headers)
  const token = localStorage.getItem('token')

  if (body !== undefined) headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const response = await fetch(`${API}${path}`, {
    ...options,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await response.json()

  if (!response.ok) throw new Error(data.error || 'Request failed')
  return data
}
