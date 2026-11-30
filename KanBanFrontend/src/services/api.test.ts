import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from './api'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('api', () => {
  it('sends GET requests with JSON headers and parses the response', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: 1 }), { status: 200 }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(api.get<{ id: number }>('/api/items')).resolves.toEqual({ id: 1 })
    expect(fetchMock).toHaveBeenCalledWith('/api/items', {
      headers: { 'Content-Type': 'application/json' },
    })
  })

  it.each([
    ['POST', (body: { title: string }) => api.post('/api/items', body)],
    ['PUT', (body: { title: string }) => api.put('/api/items/1', body)],
    ['PATCH', (body: { title: string }) => api.patch('/api/items/1', body)],
  ])('serializes the body and sends %s requests', async (method, send) => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: 1 }), { status: 200 }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await send({ title: 'Updated' })
    expect(fetchMock).toHaveBeenCalledWith(
      method === 'POST' ? '/api/items' : '/api/items/1',
      expect.objectContaining({
        method,
        body: JSON.stringify({ title: 'Updated' }),
        headers: { 'Content-Type': 'application/json' },
      }),
    )
  })

  it('handles a successful 204 DELETE response', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(api.delete('/api/items/1')).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenCalledWith('/api/items/1', expect.objectContaining({
      method: 'DELETE',
    }))
  })

  it('throws an informative error for unsuccessful responses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(null, { status: 503, statusText: 'Unavailable' }),
    ))

    await expect(api.get('/api/items')).rejects.toThrow(
      'API request failed: 503 Unavailable',
    )
  })
})
