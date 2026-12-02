import { afterEach, describe, expect, it, vi } from 'vitest'
import { boardService } from '../features/boards/services/boardService'
import type { BugUserStory, UserStory } from '../features/stories/types/story.types'
import type { WorkItemDto } from '../types/api.types'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('boardService', () => {
  it('loads database work items from the work-items endpoint', async () => {
    const workItems: WorkItemDto[] = [
      {
        id: 12,
        featureId: 3,
        title: 'Database story',
        description: 'Loaded from SQL Server',
        stateId: 2,
        state: 'ToDo',
        priorityId: 1,
        priority: 'Essential',
        type: 'UserStory',
        estimatedDays: 2,
        userNote: null,
        parentWorkItemId: null,
        ownerId: 4,
        sprintDone: null,
        sortOrder: 1,
        tasks: [{ id: 20, title: 'Verify database data', done: false }],
      },
    ]
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(workItems)))
    vi.stubGlobal('fetch', fetchMock)

    await expect(boardService.getWorkItems()).resolves.toEqual(workItems)
    expect(fetchMock).toHaveBeenCalledWith('/api/workitems', expect.any(Object))
  })

  it('loads user stories and bug stories from their current endpoints', async () => {
    const userStory: UserStory = {
      id: 1,
      type: 'user-story',
      title: 'Create account',
      description: 'Allow account creation',
      tasks: [],
      responsible: 'Anna',
      estimation: 3,
      columnId: 'backlog',
    }
    const bug: BugUserStory = {
      id: 2,
      type: 'bug',
      title: 'Account form fails',
      description: 'The form rejects valid data',
      responsible: 'Mikkel',
      estimation: 2,
      relatedUserStoryId: 1,
      columnId: 'qa-test',
    }
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([userStory])))
      .mockResolvedValueOnce(new Response(JSON.stringify([bug])))
    vi.stubGlobal('fetch', fetchMock)

    await expect(boardService.getItems()).resolves.toEqual([userStory, bug])
    expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/userstories', expect.any(Object))
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/buguserstories', expect.any(Object))
  })

  it.each([
    ['user story', { id: 1, type: 'user-story', title: 'Story', description: '', tasks: [], responsible: '', estimation: 1, columnId: 'backlog' } as UserStory, '/api/userstories/1'],
    ['bug', { id: 2, type: 'bug', title: 'Bug', description: '', responsible: '', estimation: 1, relatedUserStoryId: 1, columnId: 'backlog' } as BugUserStory, '/api/buguserstories/2'],
  ])('moves a %s using its own endpoint', async (_label, item, path) => {
    const updated = { ...item, columnId: 'done' }
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(updated)))
    vi.stubGlobal('fetch', fetchMock)

    await expect(boardService.updateColumn(item, 'done')).resolves.toEqual(updated)
    expect(fetchMock).toHaveBeenCalledWith(path, expect.objectContaining({
      method: 'PATCH',
      body: JSON.stringify({ columnId: 'done' }),
    }))
  })
})
