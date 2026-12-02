import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { KanbanBoard } from './KanbanBoard'
import type { KanbanItem, UserStory } from '../../stories/types/story.types'

const items: KanbanItem[] = [
  {
    id: 1,
    type: 'user-story',
    title: 'Create account',
    description: 'Allow account creation',
    tasks: [],
    responsible: 'Anna',
    estimation: 3,
    columnId: 'backlog',
  },
  {
    id: 2,
    type: 'bug',
    title: 'Account form fails',
    description: 'The form rejects valid data',
    responsible: 'Mikkel',
    estimation: 1,
    relatedUserStoryId: 99,
    columnId: 'qa-test',
  },
]

describe('KanbanBoard', () => {
  it('renders the columns and uses a fallback for an unknown related story', () => {
    render(
      <KanbanBoard
        items={items}
        onMove={vi.fn()}
        onEditStory={vi.fn()}
        onToggleTask={vi.fn()}
      />,
    )

    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(5)
    expect(screen.getByText('Unknown user story')).toBeInTheDocument()
  })

  it('moves the dragged card into the dropped column', () => {
    const onMove = vi.fn()
    const { container } = render(
      <KanbanBoard
        items={items}
        onMove={onMove}
        onEditStory={vi.fn()}
        onToggleTask={vi.fn()}
      />,
    )
    const card = container.querySelector('article')
    const doneColumn = screen.getByRole('heading', { name: 'Done' }).closest('.column')

    expect(card).not.toBeNull()
    expect(doneColumn).not.toBeNull()
    fireEvent.dragStart(card!)
    fireEvent.drop(doneColumn!)

    expect(onMove).toHaveBeenCalledWith(1, 'done')
  })

  it('passes story edits and task toggles to their callbacks', () => {
    const onEditStory = vi.fn()
    const onToggleTask = vi.fn()
    const storyWithTask: UserStory = {
      id: 1,
      type: 'user-story',
      title: 'Create account',
      description: 'Allow account creation',
      tasks: [{ id: 10, title: 'Validate form', completed: false }],
      responsible: 'Anna',
      estimation: 3,
      columnId: 'backlog',
    }

    render(
      <KanbanBoard
        items={[storyWithTask]}
        onMove={vi.fn()}
        onEditStory={onEditStory}
        onToggleTask={onToggleTask}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Edit Create account' }))
    fireEvent.click(within(screen.getByRole('list')).getByRole('checkbox'))

    expect(onEditStory).toHaveBeenCalledWith(storyWithTask)
    expect(onToggleTask).toHaveBeenCalledWith(10)
  })

  it('allows bug cards to be edited', () => {
    const onEditStory = vi.fn()

    render(
      <KanbanBoard
        items={[items[1]]}
        onMove={vi.fn()}
        onEditStory={onEditStory}
        onToggleTask={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Edit Account form fails' }))

    expect(onEditStory).toHaveBeenCalledWith(items[1])
  })
})
