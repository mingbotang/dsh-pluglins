const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'

export class UpstreamError extends Error {
  constructor(code, message, retryable = true) {
    super(message)
    this.code = code
    this.retryable = retryable
  }
}

/**
 * Fetch text with timeout and one retry. `encoding` supports gb18030 for Tencent.
 * @param {string} url
 * @param {{ encoding?: string, headers?: Record<string, string>, timeoutMs?: number, retries?: number }} [options]
 */
export async function fetchText(url, options = {}) {
  const { encoding = 'utf-8', headers = {}, timeoutMs = 8000, retries = 1 } = options
  let lastError
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': UA, ...headers },
        signal: controller.signal,
      })
      if (!response.ok) throw new UpstreamError('UPSTREAM_HTTP', `upstream HTTP ${response.status}`, response.status >= 500)
      const buffer = await response.arrayBuffer()
      return new TextDecoder(encoding).decode(buffer)
    } catch (error) {
      lastError = error
      if (error instanceof UpstreamError && !error.retryable) throw error
      if (attempt === retries) break
      await new Promise(resolve => setTimeout(resolve, 300))
    } finally {
      clearTimeout(timer)
    }
  }
  if (lastError instanceof UpstreamError) throw lastError
  if (lastError?.name === 'AbortError') throw new UpstreamError('UPSTREAM_TIMEOUT', 'upstream timeout')
  throw new UpstreamError('UPSTREAM_HTTP', lastError?.message ?? 'upstream fetch failed')
}

export async function fetchJson(url, options = {}) {
  const text = await fetchText(url, options)
  try {
    return JSON.parse(text)
  } catch {
    throw new UpstreamError('UPSTREAM_PARSE', 'upstream response is not JSON')
  }
}
