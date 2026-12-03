import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { KanbanBoard } from './KanbanBoard'
import type { KanbanItem, UserStory } from '../../stories/types/story.types'
import type { User } from '../../users/types/user.types'

const items: KanbanItem[] = [
  {
    id: 1,
    type: 'user-story',
    title: 'Create account',
    description: 'Allow account creation',
    tasks: [],
    ownerId: null,
    estimation: 3,
    columnId: 'backlog',
  },
  {
    id: 2,
    type: 'bug',
    title: 'Account form fails',
    description: 'The form rejects valid data',
    ownerId: null,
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
        onPriorityChange={vi.fn()}
      />,
    )

    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(5)
    expect(screen.getByText('Unknown user story')).toBeInTheDocument()
  })

  it('shows the assigned user name on a story card', () => {
    const story = { ...items[0], ownerId: 2 }
    const users: User[] = [{ id: 2, name: 'Taylor', accessLevel: 3 }]

    render(
      <KanbanBoard
        items={[story]}
        users={users}
        onMove={vi.fn()}
        onEditStory={vi.fn()}
        onToggleTask={vi.fn()}
        onPriorityChange={vi.fn()}
      />,
    )

    expect(screen.getByText('Taylor')).toBeInTheDocument()
    expect(screen.queryByText('User #2')).not.toBeInTheDocument()
  })

  it('lets the user change a card priority directly', () => {
    const onPriorityChange = vi.fn()
    render(
      <KanbanBoard
        items={items}
        onMove={vi.fn()}
        onEditStory={vi.fn()}
        onToggleTask={vi.fn()}
        onPriorityChange={onPriorityChange}
      />,
    )

    fireEvent.change(screen.getByLabelText('Priority for Create account'), {
      target: { value: '1' },
    })

    expect(onPriorityChange).toHaveBeenCalledWith(1, 1)
  })

  it('moves the dragged card into the dropped column', () => {
    const onMove = vi.fn()
    const { container } = render(
      <KanbanBoard
        items={items}
        onMove={onMove}
        onEditStory={vi.fn()}
        onToggleTask={vi.fn()}
        onPriorityChange={vi.fn()}
      />,
    )
    const card = container.querySelector('article')
    const doneColumn = screen.getByRole('heading', { name: 'Done' }).closest('.column')

    expect(card).not.toBeNull()
    expect(doneColumn).not.toBeNull()
    fireEvent.dragStart(card!)
    fireEvent.drop(doneColumn!)

    expect(onMove).toHaveBeenCalledWith(1, 'done', 0)
  })

  it.each([
    ['First', 'Third', 20, 1],
    ['Third', 'First', 80, 1],
    ['Third', 'First', 20, 0],
  ])('drops %s relative to %s at y=%i', (sourceTitle, targetTitle, clientY, sortOrder) => {
    const onMove = vi.fn()
    const stories: UserStory[] = [
      {
        id: 11,
        type: 'user-story',
        title: 'First',
        description: '',
        tasks: [],
        ownerId: null,
        estimation: 3,
        columnId: 'backlog',
        sortOrder: 0,
      },
      {
        id: 12,
        type: 'user-story',
        title: 'Second',
        description: '',
        tasks: [],
        ownerId: null,
        estimation: 3,
        columnId: 'backlog',
        sortOrder: 1,
      },
      {
        id: 13,
        type: 'user-story',
        title: 'Third',
        description: '',
        tasks: [],
        ownerId: null,
        estimation: 3,
        columnId: 'backlog',
        sortOrder: 2,
      },
    ]
    render(
      <KanbanBoard
        items={stories}
        onMove={onMove}
        onEditStory={vi.fn()}
        onToggleTask={vi.fn()}
        onPriorityChange={vi.fn()}
      />,
    )
    const source = screen.getByRole('article', { name: `Open ${sourceTitle} for editing` })
    const target = screen.getByRole('article', { name: `Open ${targetTitle} for editing` })
    Object.defineProperty(target, 'getBoundingClientRect', {
      value: () => ({
        top: 0,
        bottom: 100,
        left: 0,
        right: 100,
        width: 100,
        height: 100,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }),
    })

    fireEvent.dragStart(source)
    fireEvent.dragOver(target, { clientY })
    const dropEvent = new Event('drop', { bubbles: true, cancelable: true })
    Object.defineProperty(dropEvent, 'clientY', { value: clientY })
    fireEvent(target, dropEvent)

    expect(onMove).toHaveBeenCalledWith(
      stories.find((story) => story.title === sourceTitle)?.id,
      'backlog',
      sortOrder,
    )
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
      ownerId: null,
      estimation: 3,
      columnId: 'backlog',
    }

    render(
      <KanbanBoard
        items={[storyWithTask]}
        onMove={vi.fn()}
        onEditStory={onEditStory}
        onToggleTask={onToggleTask}
        onPriorityChange={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('article', { name: 'Open Create account for editing' }))
    fireEvent.click(within(screen.getByRole('list')).getByRole('checkbox'))

    expect(onEditStory).toHaveBeenCalledTimes(1)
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
        onPriorityChange={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('article', { name: 'Open Account form fails for editing' }))

    expect(onEditStory).toHaveBeenCalledWith(items[1])
  })

  it('opens a story for editing with the Enter key', () => {
    const onEditStory = vi.fn()

    render(
      <KanbanBoard
        items={[items[0]]}
        onMove={vi.fn()}
        onEditStory={onEditStory}
        onToggleTask={vi.fn()}
        onPriorityChange={vi.fn()}
      />,
    )

    fireEvent.keyDown(screen.getByRole('article', { name: 'Open Create account for editing' }), {
      key: 'Enter',
    })

    expect(onEditStory).toHaveBeenCalledWith(items[0])
  })

  it('does not show delete actions on board cards', () => {
    render(
      <KanbanBoard
        items={items}
        onMove={vi.fn()}
        onEditStory={vi.fn()}
        onToggleTask={vi.fn()}
        onPriorityChange={vi.fn()}
      />,
    )

    expect(screen.queryByRole('button', { name: /^Delete/ })).not.toBeInTheDocument()
  })
})
