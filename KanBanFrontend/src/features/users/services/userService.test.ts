import { afterEach, describe, expect, it, vi } from 'vitest'
import { userService } from './userService'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('userService', () => {
  it('loads users from the users endpoint', async () => {
    const users = [{ id: 1, name: 'Admin', accessLevel: 1 }]
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(users), { status: 200 }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(userService.getUsers()).resolves.toEqual(users)
    expect(fetchMock).toHaveBeenCalledWith('/api/users', expect.any(Object))
  })

  it('creates users using the acting admin id and returns the new id', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: 12 }), { status: 201 }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(userService.createUser(
      { name: 'Taylor', accessLevel: 3 },
      1,
    )).resolves.toBe(12)
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/users?actingUserId=1',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ id: 0, name: 'Taylor', accessLevel: 3 }),
      }),
    )
  })

  it('deletes users using the acting admin id', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(userService.deleteUser(12, 1)).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/users/12?actingUserId=1',
      expect.objectContaining({ method: 'DELETE' }),
    )
  })

  it('updates users using the acting admin id', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(userService.updateUser(
      12,
      { name: 'Jordan', accessLevel: 2 },
      1,
    )).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/users/12?actingUserId=1',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ id: 12, name: 'Jordan', accessLevel: 2 }),
      }),
    )
  })
})
