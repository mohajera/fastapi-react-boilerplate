import { useEffect, useState } from 'react'
import './App.css'

const apiBase = import.meta.env.VITE_BACKEND_ORIGIN

export default function App() {
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading')
  const [message, setMessage] = useState('')

  useEffect(() => {
    const url = `${apiBase.replace(/\/$/, '')}/health`
    fetch(url)
      .then((res) => res.json())
      .then((body: unknown) => {
        if (
          body &&
          typeof body === 'object' &&
          'status' in body &&
          (body as { status: string }).status === 'ok'
        ) {
          setState('ok')
          setMessage(JSON.stringify(body))
        } else {
          setState('error')
          setMessage(JSON.stringify(body))
        }
      })
      .catch((err: unknown) => {
        setState('error')
        setMessage(err instanceof Error ? err.message : 'Request failed')
      })
  }, [])

  return (
    <main className="panel">
      <h1>Backend status</h1>
      <p className="muted">
        Endpoint: <code>{apiBase}/health</code>
      </p>
      <div className={`status status-${state}`} role="status">
        {state === 'loading' && 'Checking…'}
        {state === 'ok' && 'OK — backend is healthy'}
        {state === 'error' && 'Error — backend unreachable or invalid response'}
      </div>
      {message ? (
        <pre className="raw" aria-live="polite">
          {message}
        </pre>
      ) : null}
    </main>
  )
}
