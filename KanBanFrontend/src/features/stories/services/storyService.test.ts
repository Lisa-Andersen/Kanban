import { afterEach, describe, expect, it, vi } from 'vitest'
import { storyService } from './storyService'
import type { BugUserStory, UserStory } from '../types/story.types'
import { mapKanbanItemToWorkItemDto } from './storyItemMapper'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('storyService', () => {
  it('creates a user story through the work-items endpoint', async () => {
    const story: Omit<UserStory, 'id'> = {
      type: 'user-story',
      title: 'New story',
      description: 'A description',
      tasks: [{ id: -1, title: 'First task', completed: false }],
      ownerId: 7,
      estimation: 3,
      columnId: 'backlog',
    }
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: 12 }), { status: 201 }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(storyService.createUserStory(story)).resolves.toEqual({ ...story, id: 12 })
    expect(fetchMock).toHaveBeenCalledWith('/api/workitems', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify(mapKanbanItemToWorkItemDto({ ...story, id: 0 })),
    }))
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toMatchObject({
      type: 'UserStory',
      stateId: 1,
      ownerId: 7,
      tasks: [{ id: 0, title: 'First task', done: false }],
    })
  })

  it('creates a bug with its parent work item ID', async () => {
    const bug: Omit<BugUserStory, 'id'> = {
      type: 'bug',
      title: 'A bug',
      description: 'A description',
      ownerId: null,
      estimation: 1,
      relatedUserStoryId: 1,
      columnId: 'todo',
    }
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: 13 }), { status: 201 }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(storyService.createBugStory(bug)).resolves.toEqual({ ...bug, id: 13 })
    expect(fetchMock).toHaveBeenCalledWith('/api/workitems', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify(mapKanbanItemToWorkItemDto({ ...bug, id: 0 })),
    }))
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toMatchObject({
      type: 'Bug',
      parentWorkItemId: 1,
      tasks: [],
    })
  })

  it.each([
    {
      item: {
        id: 1,
        type: 'user-story',
        title: 'Updated',
        description: 'Details',
        tasks: [{ id: 10, title: 'Task', completed: true }],
        ownerId: 4,
        estimation: 5,
        columnId: 'done',
      } as UserStory,
    },
    {
      item: {
        id: 2,
        type: 'bug',
        title: 'Updated bug',
        description: 'Updated details',
        ownerId: null,
        estimation: 2,
        relatedUserStoryId: 1,
        columnId: 'done',
      } as BugUserStory,
    },
  ])('updates a work item using PUT and accepts a no-content response', async ({ item }) => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    const update = item.type === 'user-story'
      ? storyService.updateUserStory(item)
      : storyService.updateBugStory(item)

    await expect(update).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenCalledWith(`/api/workitems/${item.id}`, expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify(mapKanbanItemToWorkItemDto(item)),
    }))
  })

  it('updates and persists the priority of a work item', async () => {
    const item: UserStory = {
      id: 21,
      type: 'user-story',
      title: 'Prioritized story',
      description: 'Details',
      tasks: [{ id: 31, title: 'Keep task data', completed: false }],
      ownerId: 7,
      estimation: 2,
      columnId: 'backlog',
      priorityId: 3,
      featureId: 4,
      userNote: 'Keep existing metadata',
      sprintDone: null,
      sortOrder: 1,
    }
    const updatedItem = { ...item, priorityId: 1 }
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(storyService.updatePriority(item, 1)).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/workitems/21',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify(mapKanbanItemToWorkItemDto(updatedItem)),
      }),
    )
  })

  it('deletes either item type through the shared work-items endpoint', async () => {
    const item: UserStory = {
      id: 8,
      type: 'user-story',
      title: 'Story',
      description: '',
      tasks: [],
      ownerId: null,
      estimation: 1,
      columnId: 'backlog',
    }
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(storyService.deleteItem(item)).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenCalledWith('/api/workitems/8', expect.objectContaining({
      method: 'DELETE',
    }))
  })

  it('moves an item with the requested state and sort order', async () => {
    const item: UserStory = {
      id: 4,
      type: 'user-story',
      title: 'Story',
      description: 'Details',
      tasks: [],
      ownerId: null,
      estimation: 1,
      columnId: 'backlog',
    }
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(storyService.moveItem(item, 'qa-test', 2)).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenCalledWith('/api/workitems/4/move', expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify(mapKanbanItemToWorkItemDto(item, 'qa-test', 2)),
    }))
  })
})
