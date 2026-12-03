import { api } from '../../../services/api'
import type { ColumnId } from '../../boards/types/board.types'
import type { BugUserStory, KanbanItem, UserStory } from '../types/story.types'
import { mapKanbanItemToWorkItemDto } from './storyItemMapper'

const WORK_ITEMS_PATH = '/api/workitems'

export const storyService = {
  async createUserStory(story: Omit<UserStory, 'id'>): Promise<UserStory> {
    const response = await api.post<{ id: number }>(
      WORK_ITEMS_PATH,
      mapKanbanItemToWorkItemDto({ ...story, id: 0 }),
    )
    return { ...story, id: response.id }
  },

  async createBugStory(story: Omit<BugUserStory, 'id'>): Promise<BugUserStory> {
    const response = await api.post<{ id: number }>(
      WORK_ITEMS_PATH,
      mapKanbanItemToWorkItemDto({ ...story, id: 0 }),
    )
    return { ...story, id: response.id }
  },

  async updateUserStory(story: UserStory): Promise<void> {
    await api.put<void>(
      `${WORK_ITEMS_PATH}/${story.id}`,
      mapKanbanItemToWorkItemDto(story),
    )
  },

  async updateBugStory(story: BugUserStory): Promise<void> {
    await api.put<void>(
      `${WORK_ITEMS_PATH}/${story.id}`,
      mapKanbanItemToWorkItemDto(story),
    )
  },

  async updatePriority(item: KanbanItem, priorityId: number): Promise<void> {
    await api.put<void>(
      `${WORK_ITEMS_PATH}/${item.id}`,
      mapKanbanItemToWorkItemDto({ ...item, priorityId }),
    )
  },

  async deleteItem(item: KanbanItem): Promise<void> {
    return api.delete(`${WORK_ITEMS_PATH}/${item.id}`)
  },

  async moveItem(
    item: KanbanItem,
    columnId: ColumnId,
    sortOrder: number,
  ): Promise<void> {
    await api.put<void>(
      `${WORK_ITEMS_PATH}/${item.id}/move`,
      mapKanbanItemToWorkItemDto(item, columnId, sortOrder),
    )
  },
}
