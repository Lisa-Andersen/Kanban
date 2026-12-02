import { api } from '../../../services/api'
import type { BugUserStory, KanbanItem, UserStory } from '../../stories/types/story.types'
import type { WorkItemDto } from '../../../types/api.types'
import type { ColumnId } from '../types/board.types'

const USER_STORIES_PATH = '/api/userstories'
const BUG_USER_STORIES_PATH = '/api/buguserstories'
const WORK_ITEMS_PATH = '/api/workitems'
const STATE_IDS: Record<ColumnId, number> = {
  backlog: 1,
  todo: 2,
  'in-progress': 3,
  'qa-test': 4,
  done: 5,
}

export const boardService = {
  async getWorkItems(): Promise<WorkItemDto[]> {
    return api.get<WorkItemDto[]>(WORK_ITEMS_PATH)
  },

  async getItems(): Promise<KanbanItem[]> {
    const [userStories, bugs] = await Promise.all([
      api.get<UserStory[]>(USER_STORIES_PATH),
      api.get<BugUserStory[]>(BUG_USER_STORIES_PATH),
    ])

    return [...userStories, ...bugs]
  },

  async updateColumn(item: KanbanItem, columnId: ColumnId): Promise<void> {
    await api.put<void>(`${WORK_ITEMS_PATH}/${item.id}/move`, {
      stateId: STATE_IDS[columnId],
    })
  },
}
