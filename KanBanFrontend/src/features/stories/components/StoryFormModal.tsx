import type { Dispatch, FormEvent, SetStateAction } from 'react'
import type { KanbanItem } from '../types/story.types'
import type { StoryDraft, StoryForm } from '../types/storyForm.types'
import type { ColumnId } from '../../boards/types/board.types'

interface StoryFormModalProps {
  form: Exclude<StoryForm, null>
  draft: StoryDraft
  setDraft: Dispatch<SetStateAction<StoryDraft>>
  editingStoryId: number | null
  items: KanbanItem[]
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
  draft,
  setDraft,
  editingStoryId,
  items,
  onClose,
  onSubmit,
}: StoryFormModalProps) {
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
            <p className="eyebrow">{form === 'bug' ? 'Bug report' : editingStoryId ? 'Edit task' : 'New task'}</p>
            <h2 id="form-title">{form === 'bug' ? 'New bug report' : editingStoryId ? 'Edit user story' : 'New user story'}</h2>
          </div>
          <button className="close-button" type="button" aria-label="Close" onClick={onClose}>×</button>
        </div>

        <form onSubmit={onSubmit}>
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
                {items.filter((item) => item.type === 'user-story').map((item) => (
                  <option key={item.id} value={item.id}>{item.title}</option>
                ))}
              </select>
            </label>
          )}

          <div className="form-row">
            <label>
              Responsible
              <input required value={draft.responsible} onChange={(event) => setDraft({ ...draft, responsible: event.target.value })} placeholder="Name" />
            </label>
            <label>
              Estimate
              <input required type="number" min="1" value={draft.estimation} onChange={(event) => setDraft({ ...draft, estimation: Number(event.target.value) })} />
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
            <button className="button ghost" type="button" onClick={onClose}>Cancel</button>
            <button className="button primary" type="submit">
              {form === 'bug' ? 'Create bug' : editingStoryId ? 'Save changes' : 'Create user story'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
