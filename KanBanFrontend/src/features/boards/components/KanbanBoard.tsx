import { useState, type DragEvent } from 'react'
import type { KanbanItem } from '../../stories/types/story.types'
import { StoryCard } from '../../stories/components/StoryCard'
import type { ColumnId } from '../types/board.types'
import type { User } from '../../users/types/user.types'

const columns: { id: ColumnId; title: string }[] = [
  { id: 'backlog', title: 'Backlog' },
  { id: 'todo', title: 'To Do' },
  { id: 'in-progress', title: 'In Progress' },
  { id: 'qa-test', title: 'QA Test' },
  { id: 'done', title: 'Done' },
]

interface KanbanBoardProps {
  items: KanbanItem[]
  onMove: (itemId: number, columnId: ColumnId, sortOrder: number) => void
  onEditStory: (story: KanbanItem) => void
  onToggleTask: (taskId: number) => void
  onPriorityChange: (itemId: number, priorityId: number) => void
  updatingPriorityIds?: ReadonlySet<number>
  users?: User[]
}

export function KanbanBoard({
  items,
  onMove,
  onEditStory,
  onToggleTask,
  onPriorityChange,
  updatingPriorityIds = new Set(),
  users = [],
}: KanbanBoardProps) {
  const [draggedId, setDraggedId] = useState<number | null>(null)
  const [dropPosition, setDropPosition] = useState<{
    itemId: number
    before: boolean
  } | null>(null)

  const relatedTitle = (storyId: number) =>
    items.find((item) => item.id === storyId)?.title ?? 'Unknown user story'

  const handleDrop = (event: DragEvent<HTMLElement>, columnId: ColumnId) => {
    event.preventDefault()
    if (draggedId !== null) {
      const sortOrder = items.filter(
        (item) => item.columnId === columnId && item.id !== draggedId,
      ).length
      onMove(draggedId, columnId, sortOrder)
    }
    setDraggedId(null)
    setDropPosition(null)
  }

  const handleDragOverCard = (event: DragEvent<HTMLElement>, itemId: number) => {
    event.preventDefault()
    if (draggedId === null || draggedId === itemId) {
      setDropPosition(null)
      return
    }

    const bounds = event.currentTarget.getBoundingClientRect()
    setDropPosition({
      itemId,
      before: event.clientY < bounds.top + bounds.height / 2,
    })
  }

  const handleDropOnCard = (
    event: DragEvent<HTMLElement>,
    columnId: ColumnId,
    targetItem: KanbanItem,
  ) => {
    event.preventDefault()
    event.stopPropagation()
    if (draggedId === null || draggedId === targetItem.id) {
      setDraggedId(null)
      setDropPosition(null)
      return
    }

    const bounds = event.currentTarget.getBoundingClientRect()
    const dropAfter = event.clientY >= bounds.top + bounds.height / 2
    const targetLane = items.filter(
      (item) => item.columnId === columnId && item.id !== draggedId,
    )
    const targetIndex = targetLane.findIndex((item) => item.id === targetItem.id)
    if (targetIndex >= 0) {
      onMove(draggedId, columnId, targetIndex + (dropAfter ? 1 : 0))
    }
    setDraggedId(null)
    setDropPosition(null)
  }

  return (
    <section className="board" aria-label="Kanban board">
      {columns.map((column) => {
        const columnItems = items.filter((item) => item.columnId === column.id)

        return (
          <div
            className="column"
            key={column.id}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => handleDrop(event, column.id)}
          >
            <div className="column-header">
              <h2>{column.title}</h2>
              <span className="count">{columnItems.length}</span>
            </div>
            <div className="card-list">
              {columnItems.map((item) => (
                <StoryCard
                  item={item}
                  key={item.id}
                  ownerName={users.find((user) => user.id === item.ownerId)?.name}
                  priorityUpdating={updatingPriorityIds.has(item.id)}
                  onPriorityChange={onPriorityChange}
                  relatedTitle={
                    item.type === 'bug' && item.relatedUserStoryId !== null
                      ? relatedTitle(item.relatedUserStoryId)
                      : undefined
                  }
                  onDragStart={() => setDraggedId(item.id)}
                  onDragOver={(event) => handleDragOverCard(event, item.id)}
                  onDrop={(event) => handleDropOnCard(event, column.id, item)}
                  onDragEnd={() => {
                    setDraggedId(null)
                    setDropPosition(null)
                  }}
                  dropIndicator={
                    dropPosition?.itemId === item.id
                      ? dropPosition.before ? 'before' : 'after'
                      : undefined
                  }
                  onEdit={() => onEditStory(item)}
                  onToggleTask={onToggleTask}
                />
              ))}
            </div>
          </div>
        )
      })}
    </section>
  )
}
