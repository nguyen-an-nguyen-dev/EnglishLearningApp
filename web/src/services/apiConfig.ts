const configuredApiUrl = import.meta.env?.VITE_API_URL

export function normalizeApiBaseUrl(value: string | undefined): string {
  const baseUrl = value?.trim().replace(/\/+$/, '')
  if (!baseUrl) return '/api'
  return /\/api$/i.test(baseUrl) ? baseUrl : `${baseUrl}/api`
}

export const API_BASE_URL = normalizeApiBaseUrl(configuredApiUrl)

export function resolveApiUrl(path: string, baseUrl = API_BASE_URL): string {
  const endpoint = path.trim().replace(/^\/+/, '').replace(/^api(?:\/|(?=\?|$))/i, '')
  if (!endpoint) return baseUrl
  return `${baseUrl}${endpoint.startsWith('?') ? '' : '/'}${endpoint}`
}

export function apiUrl(path: string): string {
  return resolveApiUrl(path)
}

export function apiOrigin(baseUrl = API_BASE_URL): string | undefined {
  if (!/^https?:\/\//i.test(baseUrl)) return undefined
  return new URL(baseUrl).origin
}

export function mediaUrl(path: string, baseUrl = API_BASE_URL): string {
  const assetPath = path.startsWith('/') ? path : `/${path}`
  return `${apiOrigin(baseUrl) ?? ''}${assetPath}`
}
