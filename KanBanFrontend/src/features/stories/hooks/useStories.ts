import { useState, type Dispatch, type FormEvent, type SetStateAction } from 'react'
import { storyService } from '../services/storyService'
import type { BugUserStory, KanbanItem, UserStory } from '../types/story.types'
import type { StoryDraft, StoryForm, StoryType } from '../types/storyForm.types'
import { createTasks } from '../../tasks/utils/taskUtils'

const emptyDraft: StoryDraft = {
  title: '',
  description: '',
  responsible: '',
  estimation: 1,
  tasks: '',
  relatedUserStoryId: null,
  columnId: 'backlog',
}

let nextTemporaryWorkItemId = -1

export function useStories(
  items: KanbanItem[],
  setItems: Dispatch<SetStateAction<KanbanItem[]>>,
  setBackendMessage: (message: string) => void,
) {
  const [form, setForm] = useState<StoryForm>(null)
  const [draft, setDraft] = useState<StoryDraft>(emptyDraft)
  const [editingStoryId, setEditingStoryId] = useState<number | null>(null)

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
      responsible: item.responsible,
      estimation: item.estimation,
      tasks: item.type === 'user-story'
        ? item.tasks.map((task) => task.title).join('\n')
        : '',
      relatedUserStoryId: item.type === 'bug' ? item.relatedUserStoryId : null,
      columnId: item.columnId,
    })
  }

  const submitStory = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const relatedUserStoryId = draft.relatedUserStoryId
    if (
      !draft.title.trim() ||
      !draft.description.trim() ||
      !draft.responsible.trim() ||
      (form === 'bug' && relatedUserStoryId === null)
    ) return

    try {
      if (form === 'user') {
        const story: Omit<UserStory, 'id' | 'type'> = {
          title: draft.title.trim(),
          description: draft.description.trim(),
          responsible: draft.responsible.trim(),
          estimation: draft.estimation,
          tasks: createTasks(draft.tasks),
          columnId: draft.columnId,
        }
        if (editingStoryId !== null) {
          const existing = items.find(
            (item): item is UserStory =>
              item.id === editingStoryId && item.type === 'user-story',
          )
          if (existing) {
            const updated: UserStory = {
              ...existing,
              ...story,
              tasks: createTasks(draft.tasks, existing.tasks),
            }
            const saved = await storyService.updateUserStory(updated)
            setItems((current) =>
              current.map((item) => item.id === editingStoryId ? saved : item),
            )
            closeForm()
            return
          }
          return
        }
        const created = await storyService.createUserStory(story)
        setItems((current) => [...current, created])
      } else if (form === 'bug') {
        if (relatedUserStoryId === null) return
        const bug: Omit<BugUserStory, 'id' | 'type'> = {
          title: draft.title.trim(),
          description: draft.description.trim(),
          responsible: draft.responsible.trim(),
          estimation: draft.estimation,
          relatedUserStoryId,
          columnId: draft.columnId,
        }
        if (editingStoryId !== null) {
          const existing = items.find(
            (item): item is BugUserStory =>
              item.id === editingStoryId && item.type === 'bug',
          )
          if (existing) {
            const updated: BugUserStory = { ...existing, ...bug }
            const saved = await storyService.updateBugStory(updated)
            setItems((current) =>
              current.map((item) => item.id === editingStoryId ? saved : item),
            )
            closeForm()
            return
          }
          return
        }
        const created = await storyService.createBugStory(bug)
        setItems((current) => [...current, created])
      }
      closeForm()
    } catch {
      if (editingStoryId !== null) {
        setItems((current) =>
          current.map((item) => {
            if (item.id !== editingStoryId) return item

            if (item.type === 'user-story' && form === 'user') {
              return {
                ...item,
                title: draft.title.trim(),
                description: draft.description.trim(),
                responsible: draft.responsible.trim(),
                estimation: draft.estimation,
                columnId: draft.columnId,
                tasks: createTasks(draft.tasks, item.tasks),
              }
            }

            if (item.type === 'bug' && form === 'bug' && relatedUserStoryId !== null) {
              return {
              ...item,
              title: draft.title.trim(),
              description: draft.description.trim(),
              responsible: draft.responsible.trim(),
              estimation: draft.estimation,
              relatedUserStoryId,
              columnId: draft.columnId,
              }
            }

            return item
          }),
        )
        setBackendMessage('The changes were saved locally because the backend is unavailable.')
        closeForm()
        return
      }

      const localId = nextTemporaryWorkItemId--

      if (form === 'user') {
        const story: UserStory = {
          id: localId,
          type: 'user-story',
          title: draft.title.trim(),
          description: draft.description.trim(),
          responsible: draft.responsible.trim(),
          estimation: draft.estimation,
          tasks: createTasks(draft.tasks),
          columnId: draft.columnId,
        }
        setItems((current) => [...current, story])
      } else if (form === 'bug') {
        if (relatedUserStoryId === null) return
        const bug: BugUserStory = {
          id: localId,
          type: 'bug',
          title: draft.title.trim(),
          description: draft.description.trim(),
          responsible: draft.responsible.trim(),
          estimation: draft.estimation,
          relatedUserStoryId,
          columnId: draft.columnId,
        }
        setItems((current) => [...current, bug])
      }

      setBackendMessage('The card was saved locally because the backend is unavailable.')
      closeForm()
    }
  }

  const deleteItem = async (item: KanbanItem) => {
    try {
      await storyService.deleteItem(item)
      setItems((current) => current.filter((currentItem) => currentItem.id !== item.id))
    } catch {
      setItems((current) => current.filter((currentItem) => currentItem.id !== item.id))
      setBackendMessage('The card was deleted locally because the backend could not delete it.')
    }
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
    submitStory,
    deleteItem,
  }
}