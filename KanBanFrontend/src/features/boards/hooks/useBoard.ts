import { useEffect, useState } from 'react'
import { boardService } from '../services/boardService'
import { initialItems } from '../boardData'
import type { KanbanItem } from '../../stories/types/story.types'
import type { ColumnId } from '../types/board.types'

const columnOrder: ColumnId[] = ['backlog', 'todo', 'in-progress', 'qa-test', 'done']

export function useBoard() {
  const [items, setItems] = useState<KanbanItem[]>(initialItems)
  const [loading, setLoading] = useState(true)
  const [backendMessage, setBackendMessage] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    boardService
      .getItems()
      .then((data) => {
        if (!cancelled) setItems(data)
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          const detail = error instanceof Error ? error.message : 'Unknown error'
          setBackendMessage(
            `Could not load work items from the backend (${detail}). Showing demo data locally.`,
          )
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const moveItem = async (itemId: number, columnId: ColumnId, requestedSortOrder: number) => {
    const item = items.find((current) => current.id === itemId)
    if (!item) return

    const sourceLane = items.filter((current) => current.columnId === item.columnId)
    const sourceIndex = sourceLane.findIndex((current) => current.id === itemId)
    const destinationLane = items
      .filter((current) => current.id !== itemId && current.columnId === columnId)
    const sortOrder = Math.max(0, Math.min(requestedSortOrder, destinationLane.length))
    if (item.columnId === columnId && sourceIndex === sortOrder) return

    setItems((current) =>
      columnOrder.flatMap((laneId) => {
        const lane = current.filter(
          (currentItem) => currentItem.columnId === laneId && currentItem.id !== itemId,
        )
        if (laneId === columnId) {
          lane.splice(sortOrder, 0, { ...item, columnId, sortOrder })
        }
        return lane.map((laneItem, index) => ({ ...laneItem, sortOrder: index }))
      }),
    )

    try {
      await boardService.updateColumn(item, columnId, sortOrder)
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unknown error'
      setBackendMessage(
        `Could not save the column change to the backend (${detail}); the change remains local.`,
      )
    }
  }

  return {
    items,
    setItems,
    loading,
    backendMessage,
    setBackendMessage,
    moveItem,
  }
}
