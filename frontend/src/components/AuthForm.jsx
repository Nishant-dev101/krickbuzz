import { useState } from 'react'
import { useAuth } from '../context/useAuth'

const AuthForm = () => {
  const { login, signup } = useAuth()
  const [isSignup, setIsSignup] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  let submitLabel = isSignup ? 'Sign up' : 'Sign in'
  if (loading) submitLabel = 'Please wait...'

  const handleSubmit = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError('')

    try {
      const credentials = { email, password }
      if (isSignup) await signup({ ...credentials, name })
      else await login(credentials)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-5 grid gap-3 rounded-xl border border-gray-200 bg-white p-4 sm:grid-cols-2"
    >
      <h2 className="text-lg font-semibold sm:col-span-2">
        {isSignup ? 'Create an account' : 'Sign in'}
      </h2>
      {isSignup && (
        <label className="grid gap-1 text-sm sm:col-span-2">
          Name
          <input
            className="rounded border border-gray-300 px-3 py-2"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            maxLength={50}
            required
          />
        </label>
      )}
      <label className="grid gap-1 text-sm">
        Email
        <input
          className="rounded border border-gray-300 px-3 py-2"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          required
        />
      </label>
      <label className="grid gap-1 text-sm">
        Password
        <input
          className="rounded border border-gray-300 px-3 py-2"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete={isSignup ? 'new-password' : 'current-password'}
          minLength={6}
          required
        />
      </label>
      {error && (
        <p className="text-sm text-red-700 sm:col-span-2" role="alert">
          {error}
        </p>
      )}
      <div className="flex items-center gap-3 sm:col-span-2">
        <button
          className="rounded bg-violet-700 px-4 py-2 font-medium text-white disabled:opacity-60"
          type="submit"
          disabled={loading}
        >
          {submitLabel}
        </button>
        <button
          className="text-sm text-violet-800 underline"
          type="button"
          onClick={() => {
            setIsSignup(!isSignup)
            setError('')
          }}
        >
          {isSignup ? 'Have an account? Sign in' : 'Create account'}
        </button>
      </div>
    </form>
  )
}

export default AuthForm
