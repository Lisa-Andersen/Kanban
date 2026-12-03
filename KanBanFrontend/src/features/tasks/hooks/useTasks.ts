import type { Dispatch, SetStateAction } from 'react'
import { storyService } from '../../stories/services/storyService'
import type { KanbanItem } from '../../stories/types/story.types'

export function useTasks(
  items: KanbanItem[],
  setItems: Dispatch<SetStateAction<KanbanItem[]>>,
  setBackendMessage: (message: string) => void,
) {
  const toggleTask = async (taskId: number) => {
    const story = items.find(
      (item) => item.type === 'user-story' && item.tasks.some((task) => task.id === taskId),
    )
    if (!story || story.type !== 'user-story') return

    const updated = {
      ...story,
      tasks: story.tasks.map((task) =>
        task.id === taskId ? { ...task, completed: !task.completed } : task,
      ),
    }
    setItems((current) =>
      current.map((item) => item.id === story.id ? updated : item),
    )

    try {
      await storyService.updateUserStory(updated)
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unknown error'
      setBackendMessage(
        `Could not save the task change to the backend (${detail}); the change remains local.`,
      )
    }
  }

  return { toggleTask }
}