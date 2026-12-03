import { afterEach, describe, expect, it, vi } from 'vitest'
import { boardService } from './boardService'
import type { WorkItemDto } from '../../../types/api.types'
import { mapKanbanItemToWorkItemDto } from '../../stories/services/storyItemMapper'
import type { UserStory } from '../../stories/types/story.types'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('boardService', () => {
  it('loads user stories and bugs from the shared work-items endpoint', async () => {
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
      {
        id: 13,
        featureId: null,
        title: 'A linked bug',
        description: 'Description',
        stateId: 4,
        state: 'QaTests',
        priorityId: 2,
        priority: 'High',
        type: 'Bug',
        estimatedDays: null,
        userNote: null,
        parentWorkItemId: 12,
        ownerId: null,
        sprintDone: null,
        sortOrder: 0,
        tasks: [],
      },
    ]
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(workItems)))
    vi.stubGlobal('fetch', fetchMock)

    await expect(boardService.getItems()).resolves.toEqual([
      {
        id: 12,
        type: 'user-story',
        title: 'Database story',
        description: 'Loaded from SQL Server',
        ownerId: 4,
        estimation: 2,
        columnId: 'todo',
        featureId: 3,
        priorityId: 1,
        userNote: null,
        sprintDone: null,
        sortOrder: 1,
        tasks: [{ id: 20, title: 'Verify database data', completed: false }],
      },
      {
        id: 13,
        type: 'bug',
        title: 'A linked bug',
        description: 'Description',
        ownerId: null,
        estimation: null,
        columnId: 'qa-test',
        featureId: null,
        priorityId: 2,
        userNote: null,
        sprintDone: null,
        sortOrder: 0,
        relatedUserStoryId: 12,
      },
    ])
    expect(fetchMock).toHaveBeenCalledWith('/api/workitems', expect.any(Object))
  })

  it('loads raw database work items for the existing JSON viewer', async () => {
    const workItems: WorkItemDto[] = []
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(workItems)))
    vi.stubGlobal('fetch', fetchMock)

    await expect(boardService.getWorkItems()).resolves.toEqual(workItems)
    expect(fetchMock).toHaveBeenCalledWith('/api/workitems', expect.any(Object))
  })

  it.each([
    ['backlog', 1],
    ['todo', 2],
    ['in-progress', 3],
    ['qa-test', 4],
    ['done', 5],
  ] as const)('moves an item to %s with a valid sort order', async (columnId, stateId) => {
    const item: UserStory = {
      id: 1,
      type: 'user-story',
      title: 'Story',
      description: '',
      tasks: [],
      ownerId: null,
      estimation: 1,
      columnId: 'backlog',
    }
    const sortOrder = 2
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(boardService.updateColumn(item, columnId, sortOrder)).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenCalledWith('/api/workitems/1/move', expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify(mapKanbanItemToWorkItemDto(item, columnId, sortOrder)),
    }))
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body)).stateId).toBe(stateId)
  })
})
