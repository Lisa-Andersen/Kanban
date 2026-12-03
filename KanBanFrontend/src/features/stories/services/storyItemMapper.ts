import type { ColumnId } from '../../boards/types/board.types'
import type { WorkItemDto } from '../../../types/api.types'
import type { KanbanItem } from '../types/story.types'

const stateById: Record<number, ColumnId> = {
  1: 'backlog',
  2: 'todo',
  3: 'in-progress',
  4: 'qa-test',
  5: 'done',
}

const stateIdByColumn: Record<ColumnId, number> = {
  backlog: 1,
  todo: 2,
  'in-progress': 3,
  'qa-test': 4,
  done: 5,
}

const stateNameById: Record<number, string> = {
  1: 'Backlog',
  2: 'ToDo',
  3: 'InProgress',
  4: 'QaTests',
  5: 'Done',
}

const priorityNameById: Record<number, string> = {
  1: 'Essential',
  2: 'High',
  3: 'Medium',
  4: 'Low',
}

export function mapWorkItemDto(dto: WorkItemDto): KanbanItem {
  const columnId = stateById[dto.stateId]
  if (!columnId) {
    throw new Error(`Unsupported work item state ID: ${dto.stateId}`)
  }

  if (!priorityNameById[dto.priorityId]) {
    throw new Error(`Unsupported work item priority ID: ${dto.priorityId}`)
  }

  const common = {
    id: dto.id,
    title: dto.title,
    description: dto.description ?? '',
    ownerId: dto.ownerId,
    estimation: dto.estimatedDays,
    columnId,
    featureId: dto.featureId,
    priorityId: dto.priorityId,
    userNote: dto.userNote,
    sprintDone: dto.sprintDone,
    sortOrder: dto.sortOrder,
  }

  if (dto.type === 'UserStory') {
    return {
      ...common,
      type: 'user-story',
      tasks: dto.tasks.map((task) => ({
        id: task.id,
        title: task.title,
        completed: task.done,
      })),
    }
  }

  if (dto.type === 'Bug') {
    return {
      ...common,
      type: 'bug',
      relatedUserStoryId: dto.parentWorkItemId,
    }
  }

  throw new Error(`Unsupported work item type: ${dto.type}`)
}

export function mapKanbanItemToWorkItemDto(
  item: KanbanItem,
  columnId: ColumnId = item.columnId,
  sortOrder: number = item.sortOrder ?? 0,
): WorkItemDto {
  const priorityId = item.priorityId ?? 3

  return {
    id: item.id,
    featureId: item.featureId ?? null,
    title: item.title,
    description: item.description,
    stateId: stateIdByColumn[columnId],
    state: stateNameById[stateIdByColumn[columnId]],
    priorityId,
    priority: priorityNameById[priorityId] ?? 'Medium',
    type: item.type === 'bug' ? 'Bug' : 'UserStory',
    estimatedDays: item.estimation,
    userNote: item.userNote ?? null,
    parentWorkItemId: item.type === 'bug' ? item.relatedUserStoryId : null,
    ownerId: item.ownerId,
    sprintDone: item.sprintDone ?? null,
    sortOrder,
    tasks: item.type === 'user-story'
      ? item.tasks.map((task) => ({
        id: task.id > 0 ? task.id : 0,
        title: task.title,
        done: task.completed,
      }))
      : [],
  }
}
