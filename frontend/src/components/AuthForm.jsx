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
  if (loading) submitLabel = 'Please wait…'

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
      className="grid gap-3 border-t-2 border-boundary bg-white px-5 py-5 sm:grid-cols-2"
    >
      <div className="sm:col-span-2">
        <h2 className="font-display text-2xl font-semibold">
          {isSignup ? 'Join the crowd' : 'Welcome back'}
        </h2>
        <p className="mt-1 text-sm text-muted">
          {isSignup
            ? 'Create an account to predict the next over.'
            : 'Sign in to make your over prediction.'}
        </p>
      </div>
      {isSignup && (
        <label className="grid gap-1.5 text-sm sm:col-span-2">
          Name
          <input
            className="w-full border border-line bg-paper px-3 py-2.5"
            name="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            maxLength={50}
            required
          />
        </label>
      )}
      <label className="grid gap-1.5 text-sm">
        Email
        <input
          className="w-full border border-line bg-paper px-3 py-2.5"
          name="email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          required
        />
      </label>
      <label className="grid gap-1.5 text-sm">
        Password
        <input
          className="w-full border border-line bg-paper px-3 py-2.5"
          name="password"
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
        {loading && (
          <span className="sr-only" role="status">
            Please wait…
          </span>
        )}
        <button
          className="bg-boundary px-4 py-2.5 font-semibold text-white hover:bg-boundary-deep disabled:opacity-60"
          type="submit"
          disabled={loading}
        >
          {submitLabel}
        </button>
        <button
          className="text-sm font-medium text-boundary underline underline-offset-4"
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
