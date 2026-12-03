import { useState, type Dispatch, type FormEvent, type SetStateAction } from 'react'
import { storyService } from '../services/storyService'
import type { BugUserStory, KanbanItem, UserStory } from '../types/story.types'
import type { StoryDraft, StoryForm, StoryType } from '../types/storyForm.types'
import type { ColumnId } from '../../boards/types/board.types'
import { createTasks } from '../../tasks/utils/taskUtils'
import type { User } from '../../users/types/user.types'

const emptyDraft: StoryDraft = {
  title: '',
  description: '',
  ownerId: '',
  estimation: 1,
  tasks: '',
  relatedUserStoryId: null,
  columnId: 'backlog',
}

let nextTemporaryWorkItemId = -1

const nextSortOrder = (items: KanbanItem[], columnId: ColumnId) =>
  items
    .filter((item) => item.columnId === columnId)
    .reduce((max, item) => Math.max(max, item.sortOrder ?? -1), -1) + 1

const replaceItem = (
  current: KanbanItem[],
  previous: KanbanItem,
  updated: KanbanItem,
  sortOrder: number,
) => {
  if (previous.columnId === updated.columnId) {
    return current.map((item) => item.id === previous.id ? updated : item)
  }

  const withoutPrevious = current.filter((item) => item.id !== previous.id)
  const previousSortOrder = previous.sortOrder
    ?? current.filter((item) => item.columnId === previous.columnId).findIndex(
      (item) => item.id === previous.id,
    )
  const adjusted = withoutPrevious.map((item) =>
    item.columnId === previous.columnId && (item.sortOrder ?? 0) > previousSortOrder
      ? { ...item, sortOrder: (item.sortOrder ?? 0) - 1 }
      : item,
  )

  return [...adjusted, { ...updated, sortOrder }]
}

export function useStories(
  items: KanbanItem[],
  setItems: Dispatch<SetStateAction<KanbanItem[]>>,
  setBackendMessage: (message: string) => void,
  users: User[],
) {
  const [form, setForm] = useState<StoryForm>(null)
  const [draft, setDraft] = useState<StoryDraft>(emptyDraft)
  const [editingStoryId, setEditingStoryId] = useState<number | null>(null)
  const [updatingPriorityIds, setUpdatingPriorityIds] = useState<Set<number>>(
    () => new Set(),
  )

  const openForm = (type: StoryType = 'user') => {
    setDraft({
      ...emptyDraft,
      relatedUserStoryId:
        type === 'bug'
          ? items.find((item) => item.type === 'user-story')?.id ?? null
          : null,
    })
    setForm(type)
  }

  const changeFormType = (type: StoryType) => {
    setForm(type)
    setDraft((current) => ({
      ...current,
      relatedUserStoryId:
        type === 'bug'
          ? items.find((item) => item.type === 'user-story')?.id ?? null
          : null,
    }))
  }

  const closeForm = () => {
    setForm(null)
    setEditingStoryId(null)
    setDraft(emptyDraft)
  }

  const openEditForm = (item: KanbanItem) => {
    setEditingStoryId(item.id)
    setForm(item.type === 'bug' ? 'bug' : 'user')
    setDraft({
      title: item.title,
      description: item.description,
      ownerId: item.ownerId?.toString() ?? '',
      estimation: item.estimation,
      tasks: item.type === 'user-story'
        ? item.tasks.map((task) => task.title).join('\n')
        : '',
      relatedUserStoryId: item.type === 'bug' ? item.relatedUserStoryId : null,
      columnId: item.columnId,
    })
  }

  const changePriority = async (itemId: number, priorityId: number) => {
    const item = items.find((candidate) => candidate.id === itemId)
    if (!item || (item.priorityId ?? 3) === priorityId || updatingPriorityIds.has(itemId)) {
      return
    }

    setUpdatingPriorityIds((current) => new Set(current).add(itemId))
    setItems((current) => current.map((candidate) =>
      candidate.id === itemId ? { ...candidate, priorityId } : candidate,
    ))

    try {
      if (item.id <= 0) {
        throw new Error('This work item has not been saved to the backend.')
      }
      await storyService.updatePriority(item, priorityId)
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unknown error'
      setItems((current) => current.map((candidate) =>
        candidate.id === itemId && candidate.priorityId === priorityId
          ? { ...candidate, priorityId: item.priorityId }
          : candidate,
      ))
      setBackendMessage(
        `Could not save the priority to the backend (${detail}); the previous priority was restored.`,
      )
    } finally {
      setUpdatingPriorityIds((current) => {
        const next = new Set(current)
        next.delete(itemId)
        return next
      })
    }
  }

  const submitStory = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const relatedUserStoryId = draft.relatedUserStoryId
    const ownerId = draft.ownerId.trim() ? Number(draft.ownerId) : null
    if (
      !draft.title.trim() ||
      !draft.description.trim() ||
      (ownerId !== null && !users.some((user) => user.id === ownerId)) ||
      (form === 'bug' && relatedUserStoryId === null)
    ) return

    try {
      if (form === 'user') {
        const story: Omit<UserStory, 'id'> = {
          type: 'user-story',
          title: draft.title.trim(),
          description: draft.description.trim(),
          ownerId,
          estimation: draft.estimation,
          tasks: createTasks(draft.tasks),
          columnId: draft.columnId,
        }
        if (editingStoryId !== null) {
          const existing = items.find(
            (item): item is UserStory =>
              item.id === editingStoryId && item.type === 'user-story',
          )
          if (!existing) return

          const updated: UserStory = {
            ...existing,
            ...story,
            tasks: createTasks(draft.tasks, existing.tasks),
          }
          const sortOrder = nextSortOrder(items, updated.columnId)
          await storyService.updateUserStory(updated)
          if (existing.columnId !== updated.columnId) {
            await storyService.moveItem(updated, updated.columnId, sortOrder)
          }
          setItems((current) => replaceItem(current, existing, updated, sortOrder))
          closeForm()
          return
        }
        const created = await storyService.createUserStory(story)
        setItems((current) => [
          ...current,
          { ...created, sortOrder: nextSortOrder(current, created.columnId) },
        ])
      } else if (form === 'bug') {
        if (relatedUserStoryId === null) return
        const bug: Omit<BugUserStory, 'id'> = {
          type: 'bug',
          title: draft.title.trim(),
          description: draft.description.trim(),
          ownerId,
          estimation: draft.estimation,
          relatedUserStoryId,
          columnId: draft.columnId,
        }
        if (editingStoryId !== null) {
          const existing = items.find(
            (item): item is BugUserStory =>
              item.id === editingStoryId && item.type === 'bug',
          )
          if (!existing) return

          const updated: BugUserStory = { ...existing, ...bug }
          const sortOrder = nextSortOrder(items, updated.columnId)
          await storyService.updateBugStory(updated)
          if (existing.columnId !== updated.columnId) {
            await storyService.moveItem(updated, updated.columnId, sortOrder)
          }
          setItems((current) => replaceItem(current, existing, updated, sortOrder))
          closeForm()
          return
        }
        const created = await storyService.createBugStory(bug)
        setItems((current) => [
          ...current,
          { ...created, sortOrder: nextSortOrder(current, created.columnId) },
        ])
      }
      closeForm()
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unknown error'
      if (editingStoryId !== null) {
        const existing = items.find((item) => item.id === editingStoryId)
        if (!existing) return

        const updated: KanbanItem = existing.type === 'user-story' && form === 'user'
          ? {
            ...existing,
            title: draft.title.trim(),
            description: draft.description.trim(),
            ownerId,
            estimation: draft.estimation,
            columnId: draft.columnId,
            tasks: createTasks(draft.tasks, existing.tasks),
          }
          : existing.type === 'bug' && form === 'bug' && relatedUserStoryId !== null
            ? {
              ...existing,
              title: draft.title.trim(),
              description: draft.description.trim(),
              ownerId,
              estimation: draft.estimation,
              relatedUserStoryId,
              columnId: draft.columnId,
            }
            : existing

        const sortOrder = nextSortOrder(items, updated.columnId)
        setItems((current) => replaceItem(current, existing, updated, sortOrder))
        setBackendMessage(
          `Could not save changes to the backend (${detail}); the changes remain local.`,
        )
        closeForm()
        return
      }

      const localId = nextTemporaryWorkItemId--
      const sortOrder = nextSortOrder(items, draft.columnId)

      if (form === 'user') {
        const story: UserStory = {
          id: localId,
          type: 'user-story',
          title: draft.title.trim(),
          description: draft.description.trim(),
          ownerId,
          estimation: draft.estimation,
          tasks: createTasks(draft.tasks),
          columnId: draft.columnId,
          sortOrder,
        }
        setItems((current) => [...current, story])
      } else if (form === 'bug' && relatedUserStoryId !== null) {
        const bug: BugUserStory = {
          id: localId,
          type: 'bug',
          title: draft.title.trim(),
          description: draft.description.trim(),
          ownerId,
          estimation: draft.estimation,
          relatedUserStoryId,
          columnId: draft.columnId,
          sortOrder,
        }
        setItems((current) => [...current, bug])
      }

      setBackendMessage(
        `Could not create the work item in the backend (${detail}); the card was created locally.`,
      )
      closeForm()
    }
  }

  const deleteItem = async (item: KanbanItem): Promise<boolean> => {
    if (
      item.type === 'user-story' &&
      items.some((candidate) =>
        candidate.type === 'bug' && candidate.relatedUserStoryId === item.id,
      )
    ) {
      return false
    }

    try {
      await storyService.deleteItem(item)
      setItems((current) => current.filter((currentItem) => currentItem.id !== item.id))
    } catch (error) {
      setItems((current) => current.filter((currentItem) => currentItem.id !== item.id))
      const detail = error instanceof Error ? error.message : 'Unknown error'
      setBackendMessage(
        `Could not delete the work item from the backend (${detail}); the card was removed locally.`,
      )
    }
    return true
  }

  return {
    form,
    draft,
    setDraft,
    editingStoryId,
    openForm,
    changeFormType,
    closeForm,
    openEditForm,
    changePriority,
    updatingPriorityIds,
    submitStory,
    deleteItem,
  }
}
