import type { DragEvent } from 'react'
import type { KanbanItem } from '../types/story.types'
import { TaskList } from '../../tasks/components/TaskList'

interface StoryCardProps {
  item: KanbanItem
  ownerName?: string
  priorityUpdating: boolean
  relatedTitle?: string
  onDragStart: () => void
  onDragOver: (event: DragEvent<HTMLElement>) => void
  onDrop: (event: DragEvent<HTMLElement>) => void
  onDragEnd: () => void
  dropIndicator?: 'before' | 'after'
  onEdit?: (story: KanbanItem) => void
  onToggleTask: (taskId: number) => void
  onPriorityChange: (itemId: number, priorityId: number) => void
}

const priorities = [
  { id: 1, label: 'Essential' },
  { id: 2, label: 'High' },
  { id: 3, label: 'Medium' },
  { id: 4, label: 'Low' },
]

export function StoryCard({
  item,
  ownerName,
  priorityUpdating,
  relatedTitle,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  dropIndicator,
  onEdit,
  onToggleTask,
  onPriorityChange,
}: StoryCardProps) {
  const ownerLabel = item.ownerId === null
    ? 'Unassigned'
    : ownerName ?? `User #${item.ownerId}`
  const priorityId = priorities.some((priority) => priority.id === item.priorityId)
    ? item.priorityId ?? 3
    : 3

  return (
    <article
      className={`card ${item.type === 'bug' ? 'bug-card' : ''} ${dropIndicator ? `drop-${dropIndicator}` : ''}`}
      draggable
      tabIndex={onEdit ? 0 : undefined}
      aria-label={onEdit ? `Open ${item.title} for editing` : undefined}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      onClick={(event) => {
        if (
          event.target instanceof Element &&
          event.target.closest('button, input, select, textarea, label, a')
        ) return
        onEdit?.(item)
      }}
      onKeyDown={(event) => {
        if (
          event.target === event.currentTarget &&
          (event.key === 'Enter' || event.key === ' ')
        ) {
          event.preventDefault()
          onEdit?.(item)
        }
      }}
    >
      <div className="card-heading">
        <span className={`badge ${item.type}`}>
          {item.type === 'bug' ? 'BUG' : 'STORY'}
        </span>
        <select
          className={`priority-select priority-${priorityId}`}
          aria-label={`Priority for ${item.title}`}
          value={priorityId}
          disabled={priorityUpdating}
          onChange={(event) => onPriorityChange(item.id, Number(event.target.value))}
        >
          {priorities.map((priority) => (
            <option key={priority.id} value={priority.id}>{priority.label}</option>
          ))}
        </select>
      </div>
      <h3>{item.title}</h3>
      <p className="description">{item.description}</p>

      {item.type === 'user-story' && item.tasks.length > 0 && (
        <TaskList
          tasks={item.tasks}
          onToggle={onToggleTask}
        />
      )}

      {item.type === 'bug' && (
        <p className="relation">
          <span>Related to</span>
          {relatedTitle ?? 'Unlinked'}
        </p>
      )}

      <div className="card-footer">
        <div className="responsible">
          <span className="avatar">{ownerLabel.charAt(0).toUpperCase()}</span>
          <span>{ownerLabel}</span>
        </div>
        <span className="estimate">
          {item.estimation === null ? 'N/A' : `${item.estimation} p`}
        </span>
      </div>
    </article>
  )
}
