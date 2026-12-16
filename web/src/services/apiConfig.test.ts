import assert from 'node:assert/strict'
import test from 'node:test'
import {
  apiOrigin,
  mediaUrl,
  normalizeApiBaseUrl,
  resolveApiUrl,
} from './apiConfig'

const renderApiUrl = 'https://english-learning-api-yms1.onrender.com/api'

test('normalizes API base URLs with or without the API path', () => {
  assert.equal(normalizeApiBaseUrl(renderApiUrl), renderApiUrl)
  assert.equal(normalizeApiBaseUrl(`${renderApiUrl}/`), renderApiUrl)
  assert.equal(normalizeApiBaseUrl('https://example.test'), 'https://example.test/api')
  assert.equal(normalizeApiBaseUrl(undefined), '/api')
})

test('resolves API paths without duplicating the API prefix', () => {
  assert.equal(
    resolveApiUrl('/api/auth/login', renderApiUrl),
    `${renderApiUrl}/auth/login`,
  )
  assert.equal(resolveApiUrl('/auth/login', renderApiUrl), `${renderApiUrl}/auth/login`)
  assert.equal(resolveApiUrl('/api/health', '/api'), '/api/health')
  assert.equal(resolveApiUrl('/api?check=1', renderApiUrl), `${renderApiUrl}?check=1`)
})

test('uses the backend origin for socket and media URLs when configured', () => {
  assert.equal(apiOrigin(renderApiUrl), 'https://english-learning-api-yms1.onrender.com')
  assert.equal(
    mediaUrl('/media/flames/flame-happy.svg', renderApiUrl),
    'https://english-learning-api-yms1.onrender.com/media/flames/flame-happy.svg',
  )
  assert.equal(
    mediaUrl('/media/flames/flame-happy.svg', '/api'),
    '/media/flames/flame-happy.svg',
  )
})
