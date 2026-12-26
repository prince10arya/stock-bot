// Local tracing with a self-hosted Laminar (Docker). See README "Tracing".

import { getTracer, Laminar } from '@lmnr-ai/lmnr'

type Env = Record<string, string | undefined>

/**
 * The env object is passed in on purpose: Next.js replaces the literal
 * `process.env.NODE_ENV` at build time, so that could never equal 'local'.
 */
export function isLocal(env: Env) {
  return env.NODE_ENV === 'local' || env.APP_ENV === 'local'
}

/** Traces hold chat text, so the address is fixed to this machine. */
export function laminarOptions(env: Env) {
  const projectApiKey = env.LMNR_PROJECT_API_KEY
  if (!isLocal(env) || !projectApiKey) return null
  return {
    projectApiKey,
    baseUrl: 'http://localhost',
    httpPort: 8000,
    grpcPort: 8001
  }
}

/**
 * Starts Laminar on the first traced reply rather than in instrumentation.ts:
 * Turbopack gives that file its own copy of the SDK, so the copy used here
 * would never be started and nothing would be traced.
 */
function startLaminar(env: Env) {
  if (Laminar.initialized()) return true
  if (!isLocal(env)) return false

  const options = laminarOptions(env)
  if (!options) {
    console.warn(
      'Laminar tracing is off: LMNR_PROJECT_API_KEY is not set. Create a key at http://localhost:5667.'
    )
    return false
  }
  // The AI SDK is traced per call, so patch no libraries.
  Laminar.initialize({ ...options, instrumentModules: {} })
  console.log(`Laminar tracing on: ${options.baseUrl}:${options.grpcPort}`)
  return true
}

/** The AI SDK telemetry setting for one reply. Undefined when not tracing. */
export function agentTelemetry(sessionId: string, env: Env = process.env) {
  if (!startLaminar(env)) return undefined
  return {
    isEnabled: true,
    tracer: getTracer(),
    functionId: 'stockbot.agent',
    metadata: { sessionId }
  }
}
