import path from 'node:path'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const repoRoot = path.resolve(__dirname, '..')
  const env = loadEnv(mode, repoRoot, '')

  const frontendHost = env.FRONTEND_HOST || 'localhost'
  const frontendPort = Number(env.FRONTEND_PORT || '5173')
  const scheme = env.BACKEND_PUBLIC_SCHEME || 'http'
  const publicHost = env.BACKEND_PUBLIC_HOST || 'localhost'
  const backendPort = env.BACKEND_PORT || '8000'
  const backendOrigin =
    (env.BACKEND_PUBLIC_URL && env.BACKEND_PUBLIC_URL.trim()) ||
    `${scheme}://${publicHost}:${backendPort}`

  // Avoid inotify watchers when Linux hits ENOSPC (set FRONTEND_USE_POLLING=1 in root .env).
  const usePolling =
    env.FRONTEND_USE_POLLING === '1' || env.FRONTEND_USE_POLLING === 'true'

  return {
    plugins: [react()],
    envDir: repoRoot,
    server: {
      host: frontendHost,
      port: frontendPort,
      strictPort: true,
      watch: {
        ignored: [
          `${repoRoot}/backend/**`,
          `${repoRoot}/**/.venv/**`,
        ],
        ...(usePolling ? { usePolling: true, interval: 1000 } : {}),
      },
    },
    define: {
      'import.meta.env.VITE_BACKEND_ORIGIN': JSON.stringify(backendOrigin),
    },
  }
})
