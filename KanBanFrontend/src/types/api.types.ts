export interface WorkTaskDto {
  id: number
  title: string
  done: boolean
}

export interface WorkItemDto {
  id: number
  featureId: number | null
  title: string
  description: string | null
  stateId: number
  state: string
  priorityId: number
  priority: string
  type: string
  estimatedDays: number | null
  userNote: string | null
  parentWorkItemId: number | null
  ownerId: number | null
  sprintDone: number | null
  sortOrder: number
  tasks: WorkTaskDto[]
}