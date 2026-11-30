import { renderHook, act } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useState } from 'react'
import { useTasks } from './useTasks'
import type { KanbanItem } from '../../stories/types/story.types'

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
    responsible: 'Anna',
    estimation: 2,
    columnId: 'backlog',
  },
  {
    id: 2,
    type: 'bug',
    title: 'Bug',
    description: 'Details',
    responsible: 'Mikkel',
    estimation: 1,
    relatedUserStoryId: 1,
    columnId: 'todo',
  },
]

describe('useTasks', () => {
  it('toggles only the task with the requested ID', () => {
    const { result } = renderHook(() => {
      const [items, setItems] = useState(initialItems)
      const { toggleTask } = useTasks(setItems)
      return { items, toggleTask }
    })

    act(() => result.current.toggleTask(10))

    expect(result.current.items[0].type).toBe('user-story')
    if (result.current.items[0].type === 'user-story') {
      expect(result.current.items[0].tasks.map((task) => task.completed)).toEqual([true, true])
    }
    expect(result.current.items[1]).toEqual(initialItems[1])
  })

  it('leaves items unchanged when the task ID does not exist', () => {
    const { result } = renderHook(() => {
      const [items, setItems] = useState(initialItems)
      const { toggleTask } = useTasks(setItems)
      return { items, toggleTask }
    })

    act(() => result.current.toggleTask(999))

    expect(result.current.items).toEqual(initialItems)
  })
})
