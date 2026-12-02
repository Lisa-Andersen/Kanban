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

  it('keeps demo items when the backend returns no items', async () => {
    vi.mocked(boardService.getItems).mockResolvedValue([])

    const { result } = renderHook(() => useBoard())

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.items).toEqual(initialItems)
  })

  it('shows a backend notice and retains demo items when loading fails', async () => {
    vi.mocked(boardService.getItems).mockRejectedValue(new Error('Unavailable'))

    const { result } = renderHook(() => useBoard())

    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.items).toEqual(initialItems)
    expect(result.current.backendMessage).toBe(
      'Some backend endpoints are still not implemented yet. Showing demo data locally.',
    )
  })

  it('moves an item optimistically and reports a failed save', async () => {
    vi.mocked(boardService.getItems).mockResolvedValue([initialItems[0]])
    vi.mocked(boardService.updateColumn).mockRejectedValue(new Error('Unavailable'))

    const { result } = renderHook(() => useBoard())
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.moveItem(initialItems[0].id, 'done')
    })

    expect(result.current.items[0].columnId).toBe('done')
    expect(boardService.updateColumn).toHaveBeenCalledWith(initialItems[0], 'done')
    expect(result.current.backendMessage).toBe(
      'The column change was saved locally. The backend is unavailable.',
    )
  })

  it('does not send a move for a missing item or its current column', async () => {
    vi.mocked(boardService.getItems).mockResolvedValue([initialItems[0]])

    const { result } = renderHook(() => useBoard())
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.moveItem(999, 'done')
      await result.current.moveItem(initialItems[0].id, initialItems[0].columnId)
    })

    expect(boardService.updateColumn).not.toHaveBeenCalled()
  })
})
