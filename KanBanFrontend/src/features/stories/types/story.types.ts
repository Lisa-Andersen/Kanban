import type { ColumnId } from '../../boards/types/board.types'
import type { Task } from '../../tasks/types/task.type'

export interface UserStory {
  id: number
  type: 'user-story'
  title: string
  description: string
  tasks: Task[]
  ownerId: number | null
  estimation: number | null
  columnId: ColumnId
  featureId?: number | null
  priorityId?: number
  userNote?: string | null
  sprintDone?: number | null
  sortOrder?: number
}

export interface BugUserStory {
  id: number
  type: 'bug'
  title: string
  description: string
  ownerId: number | null
  estimation: number | null
  relatedUserStoryId: number | null
  columnId: ColumnId
  featureId?: number | null
  priorityId?: number
  userNote?: string | null
  sprintDone?: number | null
  sortOrder?: number
}

export type KanbanItem = UserStory | BugUserStory