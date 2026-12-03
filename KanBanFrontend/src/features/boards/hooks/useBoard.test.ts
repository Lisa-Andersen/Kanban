import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { initialItems } from '../boardData'
import { boardService } from '../services/boardService'
import { useBoard } from './useBoard'

vi.mock('../services/boardService', () => ({
  boardService: {
    getItems: vi.fn(),
    updateColumn: vi.fn(),
  },
}))

beforeEach(() => {
  vi.clearAllMocks()
})

describe('useBoard', () => {
  it('loads items from the backend and clears the loading state', async () => {
    vi.mocked(boardService.getItems).mockResolvedValue([initialItems[1]])

    const { result } = renderHook(() => useBoard())

    expect(result.current.loading).toBe(true)
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.items).toEqual([initialItems[1]])
    expect(result.current.backendMessage).toBeNull()
  })

  it('shows an empty board when the backend has no work items', async () => {
    vi.mocked(boardService.getItems).mockResolvedValue([])

    const { result } = renderHook(() => useBoard())

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.items).toEqual([])
  })

  it('shows a backend notice and retains demo items when loading fails', async () => {
    vi.mocked(boardService.getItems).mockRejectedValue(new Error('Unavailable'))

    const { result } = renderHook(() => useBoard())

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.items).toEqual(initialItems)
    expect(result.current.backendMessage).toBe(
      'Could not load work items from the backend (Unavailable). Showing demo data locally.',
    )
  })

  it('moves an item optimistically and reports a failed save', async () => {
    vi.mocked(boardService.getItems).mockResolvedValue([initialItems[0]])
    vi.mocked(boardService.updateColumn).mockRejectedValue(new Error('Unavailable'))

    const { result } = renderHook(() => useBoard())
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.moveItem(initialItems[0].id, 'done', 0)
    })

    expect(result.current.items[0].columnId).toBe('done')
    expect(boardService.updateColumn).toHaveBeenCalledWith(initialItems[0], 'done', 0)
    expect(result.current.backendMessage).toBe(
      'Could not save the column change to the backend (Unavailable); the change remains local.',
    )
  })

  it('reorders work items within a column and saves the new sort order', async () => {
    const first = { ...initialItems[0], sortOrder: 0 }
    const second = { ...initialItems[0], id: 20, title: 'Second story', sortOrder: 1 }
    vi.mocked(boardService.getItems).mockResolvedValue([first, second])

    const { result } = renderHook(() => useBoard())
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.moveItem(second.id, 'backlog', 0)
    })

    expect(result.current.items.map((item) => item.id)).toEqual([second.id, first.id])
    expect(result.current.items.map((item) => item.sortOrder)).toEqual([0, 1])
    expect(boardService.updateColumn).toHaveBeenCalledWith(second, 'backlog', 0)
  })

  it('does not send a move for a missing item or its current column', async () => {
    vi.mocked(boardService.getItems).mockResolvedValue([initialItems[0]])

    const { result } = renderHook(() => useBoard())
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.moveItem(999, 'done', 0)
      await result.current.moveItem(initialItems[0].id, initialItems[0].columnId, 0)
    })

    expect(boardService.updateColumn).not.toHaveBeenCalled()
  })
})
