import { afterEach, describe, expect, it, vi } from 'vitest'
import { storyService } from './storyService'
import type { BugUserStory, UserStory } from '../types/story.types'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('storyService', () => {
  it('creates a user story with the current endpoint and payload', async () => {
    const story = {
      title: 'New story',
      description: 'A description',
      tasks: [],
      responsible: 'Anna',
      estimation: 3,
      columnId: 'backlog' as const,
    }
    const response = { ...story, id: 1, type: 'user-story' as const }
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(response)))
    vi.stubGlobal('fetch', fetchMock)

    await expect(storyService.createUserStory(story)).resolves.toEqual(response)
    expect(fetchMock).toHaveBeenCalledWith('/api/userstories', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify(story),
    }))
  })

  it('creates a bug story with its related story ID', async () => {
    const bug = {
      title: 'A bug',
      description: 'A description',
      responsible: 'Mikkel',
      estimation: 1,
      relatedUserStoryId: 1,
      columnId: 'todo' as const,
    }
    const response = { ...bug, id: 2, type: 'bug' as const }
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(response)))
    vi.stubGlobal('fetch', fetchMock)

    await expect(storyService.createBugStory(bug)).resolves.toEqual(response)
    expect(fetchMock).toHaveBeenCalledWith('/api/buguserstories', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify(bug),
    }))
  })

  it('updates a user story with PUT', async () => {
    const story: UserStory = {
      id: 1,
      type: 'user-story',
      title: 'Updated',
      description: 'Details',
      tasks: [],
      responsible: 'Anna',
      estimation: 5,
      columnId: 'done',
    }
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(story)))
    vi.stubGlobal('fetch', fetchMock)

    await expect(storyService.updateUserStory(story)).resolves.toEqual(story)
    expect(fetchMock).toHaveBeenCalledWith('/api/userstories/1', expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify(story),
    }))
  })

  it('updates a bug story with PUT', async () => {
    const bug: BugUserStory = {
      id: 2,
      type: 'bug',
      title: 'Updated bug',
      description: 'Updated details',
      responsible: 'Mikkel',
      estimation: 2,
      relatedUserStoryId: 1,
      columnId: 'done',
    }
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(bug)))
    vi.stubGlobal('fetch', fetchMock)

    await expect(storyService.updateBugStory(bug)).resolves.toEqual(bug)
    expect(fetchMock).toHaveBeenCalledWith('/api/buguserstories/2', expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify(bug),
    }))
  })

  it.each([
    [{ id: 1, type: 'user-story', title: 'Story', description: '', tasks: [], responsible: '', estimation: 1, columnId: 'backlog' } as UserStory, '/api/userstories/1'],
    [{ id: 2, type: 'bug', title: 'Bug', description: '', responsible: '', estimation: 1, relatedUserStoryId: 1, columnId: 'backlog' } as BugUserStory, '/api/buguserstories/2'],
  ])('deletes an item using its type-specific endpoint', async (item, path) => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(storyService.deleteItem(item)).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenCalledWith(path, expect.objectContaining({ method: 'DELETE' }))
  })
})
