import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { callMiniMax } from '../api.js'

const baseParams = {
  apiKey: 'k',
  apiUrl: 'https://api.test/v1/chat/completions',
  model: 'm',
  systemPrompt: 's',
  userPrompt: 'u',
  timeoutMs: 5000,
  retryAttempts: 1,
  retryBackoffMs: 100,
}

const mockResponse = (status, body, { ok = status >= 200 && status < 300 } = {}) => ({
  ok,
  status,
  text: () => Promise.resolve(typeof body === 'string' ? body : JSON.stringify(body)),
})

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn())
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('callMiniMax', () => {
  it('returns content on success', async () => {
    fetch.mockResolvedValueOnce(mockResponse(200, { choices: [{ message: { content: 'hello' } }] }))
    const result = await callMiniMax(baseParams)
    expect(result).toBe('hello')
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('throws on HTTP 4xx without retrying', async () => {
    fetch.mockResolvedValue(mockResponse(400, { error: 'bad request' }))
    await expect(callMiniMax(baseParams)).rejects.toThrow(/MiniMax API error 400/)
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('retries on HTTP 5xx then succeeds', async () => {
    fetch
      .mockResolvedValueOnce(mockResponse(503, { error: 'unavailable' }))
      .mockResolvedValueOnce(mockResponse(200, { choices: [{ message: { content: 'recovered' } }] }))
    const result = await callMiniMax({ ...baseParams, retryAttempts: 2, retryBackoffMs: 1 })
    expect(result).toBe('recovered')
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('gives up after all attempts on persistent 5xx', async () => {
    fetch.mockResolvedValue(mockResponse(500, { error: 'persistent' }))
    await expect(callMiniMax({ ...baseParams, retryAttempts: 3, retryBackoffMs: 1 })).rejects.toThrow(/MiniMax API error 500/)
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  it('retries on network failure then succeeds', async () => {
    fetch
      .mockRejectedValueOnce(new Error('ECONNRESET'))
      .mockResolvedValueOnce(mockResponse(200, { choices: [{ message: { content: 'ok' } }] }))
    const result = await callMiniMax({ ...baseParams, retryAttempts: 2, retryBackoffMs: 1 })
    expect(result).toBe('ok')
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('throws on empty content', async () => {
    fetch.mockResolvedValueOnce(mockResponse(200, { choices: [{ message: { content: '' } }] }))
    await expect(callMiniMax(baseParams)).rejects.toThrow(/empty response/)
  })

  it('throws on invalid JSON', async () => {
    fetch.mockResolvedValueOnce(mockResponse(200, 'not json'))
    await expect(callMiniMax(baseParams)).rejects.toThrow(/invalid JSON/)
  })

  it('sends Authorization header with bearer token', async () => {
    fetch.mockResolvedValueOnce(mockResponse(200, { choices: [{ message: { content: 'hi' } }] }))
    await callMiniMax(baseParams)
    const [, init] = fetch.mock.calls[0]
    expect(init.headers.Authorization).toBe('Bearer k')
  })

  it('sends system and user messages in order', async () => {
    fetch.mockResolvedValueOnce(mockResponse(200, { choices: [{ message: { content: 'hi' } }] }))
    await callMiniMax(baseParams)
    const [, init] = fetch.mock.calls[0]
    const body = JSON.parse(init.body)
    expect(body.messages).toEqual([
      { role: 'system', content: 's' },
      { role: 'user', content: 'u' },
    ])
    expect(body.model).toBe('m')
  })

  it('waits at least retryBackoffMs × attempt between retries', async () => {
    const start = Date.now()
    fetch
      .mockRejectedValueOnce(new Error('fail'))
      .mockResolvedValueOnce(mockResponse(200, { choices: [{ message: { content: 'ok' } }] }))
    await callMiniMax({ ...baseParams, retryAttempts: 2, retryBackoffMs: 50 })
    const elapsed = Date.now() - start
    expect(elapsed).toBeGreaterThanOrEqual(50)
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})
