import { renderHook, act } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { useTasks } from './useTasks'
import { storyService } from '../../stories/services/storyService'
import type { KanbanItem } from '../../stories/types/story.types'

vi.mock('../../stories/services/storyService', () => ({
  storyService: {
    updateUserStory: vi.fn(),
  },
}))

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(storyService.updateUserStory).mockResolvedValue()
})

const initialItems: KanbanItem[] = [
  {
    id: 1,
    type: 'user-story',
    title: 'Story',
    description: 'Details',
    tasks: [
      { id: 10, title: 'First task', completed: false },
      { id: 11, title: 'Second task', completed: true },
    ],
    ownerId: null,
    estimation: 2,
    columnId: 'backlog',
  },
  {
    id: 2,
    type: 'bug',
    title: 'Bug',
    description: 'Details',
    ownerId: null,
    estimation: 1,
    relatedUserStoryId: 1,
    columnId: 'todo',
  },
]

describe('useTasks', () => {
  it('toggles and persists only the task with the requested ID', async () => {
    const setBackendMessage = vi.fn()
    const { result } = renderHook(() => {
      const [items, setItems] = useState(initialItems)
      const { toggleTask } = useTasks(items, setItems, setBackendMessage)
      return { items, toggleTask }
    })

    await act(async () => result.current.toggleTask(10))

    expect(result.current.items[0].type).toBe('user-story')
    if (result.current.items[0].type === 'user-story') {
      expect(result.current.items[0].tasks.map((task) => task.completed)).toEqual([true, true])
      expect(storyService.updateUserStory).toHaveBeenCalledWith(result.current.items[0])
    }
    expect(result.current.items[1]).toEqual(initialItems[1])
    expect(setBackendMessage).not.toHaveBeenCalled()
  })

  it('leaves items unchanged when the task ID does not exist', async () => {
    const setBackendMessage = vi.fn()
    const { result } = renderHook(() => {
      const [items, setItems] = useState(initialItems)
      const { toggleTask } = useTasks(items, setItems, setBackendMessage)
      return { items, toggleTask }
    })

    await act(async () => result.current.toggleTask(999))

    expect(result.current.items).toEqual(initialItems)
    expect(storyService.updateUserStory).not.toHaveBeenCalled()
  })
})
