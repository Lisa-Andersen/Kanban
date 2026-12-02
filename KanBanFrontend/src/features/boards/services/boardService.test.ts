import { afterEach, describe, expect, it, vi } from 'vitest'
import { boardService } from './boardService'
import type { BugUserStory, UserStory } from '../../stories/types/story.types'
import type { WorkItemDto } from '../../../types/api.types'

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
    ['backlog', 1],
    ['todo', 2],
    ['in-progress', 3],
    ['qa-test', 4],
    ['done', 5],
  ] as const)('moves an item to %s using PUT and its state ID', async (columnId, stateId) => {
    const item: UserStory = {
      id: 1,
      type: 'user-story',
      title: 'Story',
      description: '',
      tasks: [],
      responsible: '',
      estimation: 1,
      columnId: 'backlog',
    }
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(boardService.updateColumn(item, columnId)).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenCalledWith(`/api/workitems/1/move`, expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify({ stateId }),
    }))
  })
})
