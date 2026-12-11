
const defaultAnalyticsApiUrl = 'https://jsonplaceholder.typicode.com/todos'

const defaultApiBaseUrl = 'https://unniintern.onrender.com/api'

export function getApiBaseUrl() {
  const configuredUrl = import.meta.env.VITE_API_BASE_URL

  const url = new URL(configuredUrl || defaultApiBaseUrl)

  if (url.protocol !== 'https:') {
    throw new Error('The application API must use HTTPS in production.')
  }

  return url.toString().replace(/\/+$/, '')
}

export function getAnalyticsApiUrl() {
  const configuredUrl =
    import.meta.env.VITE_ANALYTICS_API_URL || defaultAnalyticsApiUrl

  const url = new URL(configuredUrl)

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error('The analytics API URL must use HTTP or HTTPS.')
  }

  return url.toString()
}
