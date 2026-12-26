import { Laminar } from '@lmnr-ai/lmnr'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { agentTelemetry, isLocal, laminarOptions } from './laminar.ts'

test('tracing is on only when NODE_ENV or APP_ENV is local', () => {
  assert.equal(isLocal({ NODE_ENV: 'local' }), true)
  // Next.js overwrites NODE_ENV from .env files, so .env users set APP_ENV.
  assert.equal(isLocal({ NODE_ENV: 'development', APP_ENV: 'local' }), true)
  assert.equal(isLocal({ NODE_ENV: 'development' }), false)
  assert.equal(isLocal({ NODE_ENV: 'production' }), false)
  assert.equal(isLocal({}), false)
})

test('traces go to the Docker instance on this machine, never the cloud', () => {
  assert.deepEqual(
    laminarOptions({ APP_ENV: 'local', LMNR_PROJECT_API_KEY: 'test-key' }),
    {
      projectApiKey: 'test-key',
      baseUrl: 'http://localhost',
      httpPort: 8000,
      grpcPort: 8001
    }
  )
})

test('no tracing without a project key or outside local', () => {
  assert.equal(laminarOptions({ APP_ENV: 'local' }), null)
  assert.equal(laminarOptions({ LMNR_PROJECT_API_KEY: 'test-key' }), null)
})

test('replies are not traced outside local', () => {
  assert.equal(agentTelemetry('chat-1', {}), undefined)
  assert.equal(Laminar.initialized(), false)
})

test('the first local reply starts Laminar and gets a tracer', async () => {
  const env = { APP_ENV: 'local', LMNR_PROJECT_API_KEY: 'test-key' }
  const telemetry = agentTelemetry('chat-1', env)
  assert.equal(Laminar.initialized(), true)
  assert.equal(telemetry?.metadata.sessionId, 'chat-1')
  await Laminar.shutdown()
})
