import { api } from '../../../services/api'
import type { KanbanItem } from '../../stories/types/story.types'
import { mapKanbanItemToWorkItemDto, mapWorkItemDto } from '../../stories/services/storyItemMapper'
import type { WorkItemDto } from '../../../types/api.types'
import type { ColumnId } from '../types/board.types'

const WORK_ITEMS_PATH = '/api/workitems'

export const boardService = {
  async getWorkItems(): Promise<WorkItemDto[]> {
    return api.get<WorkItemDto[]>(WORK_ITEMS_PATH)
  },

  async getItems(): Promise<KanbanItem[]> {
    const workItems = await api.get<WorkItemDto[]>(WORK_ITEMS_PATH)
    return workItems.map(mapWorkItemDto)
  },

  async updateColumn(
    item: KanbanItem,
    columnId: ColumnId,
    sortOrder: number,
  ): Promise<void> {
    const workItem = mapKanbanItemToWorkItemDto(item, columnId, sortOrder)
    await api.put<void>(`${WORK_ITEMS_PATH}/${item.id}/move`, workItem)
  },
}
