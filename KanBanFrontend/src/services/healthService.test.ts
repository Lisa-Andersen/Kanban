import { afterEach, describe, expect, it, vi } from 'vitest'
import { healthService } from './healthService'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('healthService', () => {
  it('requests the backend health endpoint and returns its message', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: 'Welcome to the Kanban API!' }), {
        status: 200,
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(healthService.check()).resolves.toBe('Welcome to the Kanban API!')
    expect(fetchMock).toHaveBeenCalledWith('/api/health', expect.any(Object))
  })

  it('propagates failed health checks', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(null, { status: 503, statusText: 'Unavailable' }),
    ))

    await expect(healthService.check()).rejects.toThrow(
      'API request failed: 503 Unavailable',
    )
  })
})
