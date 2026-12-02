import { useEffect, useState } from 'react'
import { boardService } from '../services/boardService'
import { initialItems } from '../boardData'
import type { KanbanItem } from '../../stories/types/story.types'
import type { ColumnId } from '../types/board.types'

export function useBoard() {
  const [items, setItems] = useState<KanbanItem[]>(initialItems)
  const [loading, setLoading] = useState(true)
  const [backendMessage, setBackendMessage] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    boardService
      .getItems()
      .then((data) => {
        if (!cancelled && data.length > 0) setItems(data)
      })
      .catch(() => {
        if (!cancelled) {
          setBackendMessage('Some backend endpoints are still not implemented yet. Showing demo data locally.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const moveItem = async (itemId: number, columnId: ColumnId) => {
    const item = items.find((current) => current.id === itemId)
    if (!item || item.columnId === columnId) return

    setItems((current) =>
      current.map((currentItem) =>
        currentItem.id === itemId ? { ...currentItem, columnId } : currentItem,
      ),
    )

    try {
      await boardService.updateColumn(item, columnId)
    } catch {
      setBackendMessage('The column change was saved locally. The backend is unavailable.')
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
