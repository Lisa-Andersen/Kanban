import { useState, type ChangeEvent, type Dispatch, type FormEvent, type SetStateAction } from 'react'
import type { KanbanItem } from '../types/story.types'
import type { StoryDraft, StoryForm, StoryType } from '../types/storyForm.types'
import type { ColumnId } from '../../boards/types/board.types'

interface StoryFormModalProps {
  form: Exclude<StoryForm, null>
  onFormChange: (form: StoryType) => void
  draft: StoryDraft
  setDraft: Dispatch<SetStateAction<StoryDraft>>
  editingStoryId: number | null
  editingItem: KanbanItem | null
  items: KanbanItem[]
  onDeleteItem: (item: KanbanItem) => Promise<boolean>
  onClose: () => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}

const columns: { id: ColumnId; title: string }[] = [
  { id: 'backlog', title: 'Backlog' },
  { id: 'todo', title: 'To Do' },
  { id: 'in-progress', title: 'In Progress' },
  { id: 'qa-test', title: 'QA Test' },
  { id: 'done', title: 'Done' },
]

export function StoryFormModal({
  form,
  onFormChange,
  draft,
  setDraft,
  editingStoryId,
  editingItem,
  items,
  onDeleteItem,
  onClose,
  onSubmit,
}: StoryFormModalProps) {
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const availableOwnerIds = [...new Set(
    items.flatMap((item) => item.ownerId === null ? [] : [item.ownerId]),
  )].sort((a, b) => a - b)
  const hasLinkedBugs = editingItem?.type === 'user-story' && items.some(
    (item) => item.type === 'bug' && item.relatedUserStoryId === editingItem.id,
  )

  const confirmDelete = async () => {
    if (!editingItem) return

    setIsDeleting(true)
    try {
      if (await onDeleteItem(editingItem)) {
        onClose()
      } else {
        setDeleteError('Delete the linked Bug User Stories before deleting this User Story.')
      }
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="form-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <p className="eyebrow">{editingStoryId !== null ? 'Edit work item' : 'New work item'}</p>
            <h2 id="form-title">
              {editingStoryId !== null
                ? form === 'bug' ? 'Edit Bug User Story' : 'Edit User Story'
                : 'New User Story'}
            </h2>
          </div>
          <button className="close-button" type="button" aria-label="Close" onClick={onClose}>×</button>
        </div>

        <form onSubmit={onSubmit}>
          {editingStoryId === null && (
            <label>
              Work item type
              <select
                aria-label="Work item type"
                value={form}
                onChange={(event: ChangeEvent<HTMLSelectElement>) =>
                  onFormChange(event.target.value === 'bug' ? 'bug' : 'user')
                }
              >
                <option value="user">User Story</option>
                <option value="bug">Bug User Story</option>
              </select>
            </label>
          )}

          <label>
            Title
            <input required value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} placeholder="Enter a short title" />
          </label>
          <label>
            Description
            <textarea required rows={3} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} placeholder="Describe the user story" />
          </label>

          {form === 'user' && (
            <label>
              Tasks (one per line)
              <textarea rows={4} value={draft.tasks} onChange={(event) => setDraft({ ...draft, tasks: event.target.value })} placeholder={'Build component\nAdd tests'} />
            </label>
          )}

          {form === 'bug' && (
            <label>
              Related user story
              <select
                required
                value={draft.relatedUserStoryId ?? ''}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    relatedUserStoryId: event.target.value ? Number(event.target.value) : null,
                  })
                }
              >
                <option value="" disabled>Select a user story</option>
                {items.filter((item) => item.type === 'user-story').map((item) => (
                  <option key={item.id} value={item.id}>{item.title}</option>
                ))}
              </select>
            </label>
          )}

          <div className="form-row">
            <label>
              Owner ID (optional)
              <select
                aria-label="Owner ID (optional)"
                value={draft.ownerId}
                onChange={(event) => setDraft({ ...draft, ownerId: event.target.value })}
              >
                <option value="">Unassigned</option>
                {availableOwnerIds.map((ownerId) => (
                  <option key={ownerId} value={ownerId}>User #{ownerId}</option>
                ))}
              </select>
              <small>Only IDs already assigned to work items are available.</small>
            </label>
            <label>
              Estimate
              <input
                type="number"
                min="0"
                value={draft.estimation ?? ''}
                onChange={(event) => setDraft({
                  ...draft,
                  estimation: event.target.value === '' ? null : Number(event.target.value),
                })}
              />
            </label>
          </div>

          <label>
            Column
            <select value={draft.columnId} onChange={(event) => setDraft({ ...draft, columnId: event.target.value as ColumnId })}>
              {columns.map((column) => (
                <option key={column.id} value={column.id}>{column.title}</option>
              ))}
            </select>
          </label>

          <div className="modal-actions">
            {editingItem && (
              <button
                className="button secondary delete-work-item"
                type="button"
                onClick={() => setShowDeleteConfirmation(true)}
              >
                Delete
              </button>
            )}
            <div className="modal-actions-right">
              <button className="button ghost" type="button" onClick={onClose}>Cancel</button>
              <button className="button primary" type="submit">
                {editingStoryId !== null
                  ? 'Save changes'
                  : form === 'bug' ? 'Create Bug User Story' : 'Create User Story'}
              </button>
            </div>
          </div>
        </form>
      </section>
      {showDeleteConfirmation && editingItem && (
        <div
          className="confirmation-backdrop"
          role="presentation"
          onMouseDown={(event) => event.stopPropagation()}
        >
          <section
            className="confirmation-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-confirmation-title"
            aria-describedby="delete-confirmation-description"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <h2 id="delete-confirmation-title">Confirm deletion</h2>
            <p id="delete-confirmation-description">
              Delete &quot;{editingItem.title}&quot;? This cannot be undone.
            </p>
            {hasLinkedBugs && (
              <p role="alert">
                Delete the linked Bug User Stories before deleting this User Story.
              </p>
            )}
            {deleteError && <p role="alert">{deleteError}</p>}
            <div className="modal-actions">
              <button
                className="button ghost"
                type="button"
                disabled={isDeleting}
                onClick={() => setShowDeleteConfirmation(false)}
              >
                Cancel
              </button>
              <button
                className="button danger"
                type="button"
                disabled={isDeleting || hasLinkedBugs}
                onClick={confirmDelete}
              >
                {isDeleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
