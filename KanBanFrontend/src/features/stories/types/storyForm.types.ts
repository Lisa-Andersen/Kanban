import type { ColumnId } from '../../boards/types/board.types'

export type StoryType = 'user' | 'bug'
export type StoryForm = StoryType | null

export interface StoryDraft {
  title: string
  description: string
  ownerId: string
  estimation: number | null
  tasks: string
  relatedUserStoryId: number | null
  columnId: ColumnId
}
