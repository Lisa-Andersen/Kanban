import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

// Mock the fetch function globally for all tests in this file
describe('Kanban board', () => {

  // Before each test, stub the global fetch function to simulate backend unavailability  
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('Backend unavailable')),
    )
  })

  // Cleanup after each test to ensure a clean state for the next test
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  // Test to verify that all board columns and demo stories are displayed correctly
  it('shows all board columns and demo stories', async () => {
    render(<App />)

    expect(await screen.findByText('Backlog')).toBeInTheDocument()
    expect(screen.getByText('To Do')).toBeInTheDocument()
    expect(screen.getByText('In Progress')).toBeInTheDocument()
    expect(screen.getByText('QA Test')).toBeInTheDocument()
    expect(screen.getByText('Done')).toBeInTheDocument()
    expect(screen.getByText('Create a new user')).toBeInTheDocument()
  })

  // Test to verify that a user story can be created locally and displayed on the board
  it('creates a user story locally', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(await screen.findByRole('button', { name: 'New User Story' }))

    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText('Title'), 'Payment flow')
    await user.type(within(dialog).getByLabelText('Description'), 'A user can complete a payment')
    await user.type(within(dialog).getByLabelText('Tasks (one per line)'), 'Add button')
    await user.type(within(dialog).getByLabelText('Responsible'), 'Freja')
    await user.clear(within(dialog).getByLabelText('Estimate'))
    await user.type(within(dialog).getByLabelText('Estimate'), '8')
    await user.click(within(dialog).getByRole('button', { name: 'Create User Story' }))

    expect(await screen.findByText('Payment flow')).toBeInTheDocument()
    expect(screen.getByText('Add button')).toBeInTheDocument()
  })

  it('creates a user story through the backend when the request succeeds', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) === '/api/userstories' && init?.method === 'POST') {
        const story = JSON.parse(String(init.body))
        return new Response(JSON.stringify({ ...story, id: 42, type: 'user-story' }), {
          status: 201,
        })
      }

      return new Response(JSON.stringify([]), { status: 200 })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)

    await user.click(await screen.findByRole('button', { name: 'New User Story' }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText('Title'), 'Backend story')
    await user.type(within(dialog).getByLabelText('Description'), 'Saved remotely')
    await user.type(within(dialog).getByLabelText('Responsible'), 'Freja')
    await user.click(within(dialog).getByRole('button', { name: 'Create User Story' }))

    expect(await screen.findByText('Backend story')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/userstories',
      expect.objectContaining({ method: 'POST' }),
    )
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  // Test to verify that a bug story can be created and linked to a user story
  it('creates a bug story linked to a user story', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(await screen.findByRole('button', { name: 'New User Story' }))

    const dialog = screen.getByRole('dialog')
    await user.selectOptions(within(dialog).getByLabelText('Work item type'), 'bug')
    expect(within(dialog).getByLabelText('Related user story')).toBeInTheDocument()
    await user.type(within(dialog).getByLabelText('Title'), 'Login fails')
    await user.type(within(dialog).getByLabelText('Description'), 'Login returns an error')
    await user.type(within(dialog).getByLabelText('Responsible'), 'Mads')
    await user.click(within(dialog).getByRole('button', { name: 'Create Bug User Story' }))

    expect(await screen.findByText('Login fails')).toBeInTheDocument()
    expect(screen.getAllByText('Create a new user').length).toBeGreaterThanOrEqual(2)
  })

  // Test to verify that a task checkbox can be toggled correctly
  it('toggles a task checkbox', async () => {
    const user = userEvent.setup()
    render(<App />)

    const checkbox = await screen.findByRole('checkbox', { name: 'Add validation' })
    expect(checkbox).not.toBeChecked()

    await user.click(checkbox)
    expect(checkbox).toBeChecked()
  })

  // Test to verify that an existing user story can be edited and updated correctly
  it('edits an existing user story', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(await screen.findByRole('article', { name: 'Open Create a new user for editing' }))

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).queryByLabelText('Work item type')).not.toBeInTheDocument()
    const title = within(dialog).getByLabelText('Title')
    await user.clear(title)
    await user.type(title, 'User creation updated')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('User creation updated')).toBeInTheDocument()
  })

  // Test to verify that duplicate task keys are not created when a task title is repeated
  it('does not create duplicate task keys when a task title is repeated', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(await screen.findByRole('button', { name: 'New User Story' }))
    const dialog = screen.getByRole('dialog')

    await user.type(within(dialog).getByLabelText('Title'), 'Story with repeated tasks')
    await user.type(within(dialog).getByLabelText('Description'), 'Description')
    await user.type(within(dialog).getByLabelText('Tasks (one per line)'), 'Same task\nSame task')
    await user.type(within(dialog).getByLabelText('Responsible'), 'Anna')
    await user.click(within(dialog).getByRole('button', { name: 'Create User Story' }))

    expect(await screen.findAllByText('Same task')).toHaveLength(1)
  })

  it('edits an existing bug user story', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(await screen.findByRole('article', { name: 'Open Card disappears after refresh for editing' }))

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: 'Edit Bug User Story' })).toBeInTheDocument()
    expect(within(dialog).queryByLabelText('Work item type')).not.toBeInTheDocument()
    expect(within(dialog).getByLabelText('Related user story')).toHaveValue('2')

    const title = within(dialog).getByLabelText('Title')
    await user.clear(title)
    await user.type(title, 'Card stays in its new column')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('Card stays in its new column')).toBeInTheDocument()
  })

  it('confirms and deletes a user story from its edit modal and removes its tasks', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(await screen.findByRole('article', { name: 'Open Create a new user for editing' }))
    const editDialog = screen.getByRole('dialog')
    await user.click(within(editDialog).getByRole('button', { name: 'Delete' }))

    const confirmation = screen.getByRole('alertdialog')
    expect(confirmation).toHaveTextContent(
      'Delete "Create a new user"? This cannot be undone.',
    )
    await user.click(within(confirmation).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByText('The card was deleted locally because the backend could not delete it.')).toBeInTheDocument()
    expect(screen.queryByText('Create a new user')).not.toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: 'Add validation' })).not.toBeInTheDocument()
    expect(fetch).toHaveBeenCalledWith('/api/workitems/1', expect.objectContaining({
      method: 'DELETE',
    }))
  })

  it('confirms and deletes a bug user story without deleting its related user story', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(await screen.findByRole('article', { name: 'Open Card disappears after refresh for editing' }))
    const editDialog = screen.getByRole('dialog')
    await user.click(within(editDialog).getByRole('button', { name: 'Delete' }))
    const confirmation = screen.getByRole('alertdialog')
    await user.click(within(confirmation).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByText('The card was deleted locally because the backend could not delete it.')).toBeInTheDocument()
    expect(screen.queryByText('Card disappears after refresh')).not.toBeInTheDocument()
    expect(screen.getByText('Filter Kanban cards')).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledWith('/api/workitems/3', expect.objectContaining({
      method: 'DELETE',
    }))
  })

  it('leaves a work item unchanged when deletion is cancelled', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(await screen.findByRole('article', { name: 'Open Create a new user for editing' }))
    const editDialog = screen.getByRole('dialog')
    await user.click(within(editDialog).getByRole('button', { name: 'Delete' }))
    const confirmation = screen.getByRole('alertdialog')
    await user.click(within(confirmation).getByRole('button', { name: 'Cancel' }))

    expect(screen.getByText('Create a new user')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(screen.queryByText('The card was deleted locally because the backend could not delete it.')).not.toBeInTheDocument()
    expect(vi.mocked(fetch).mock.calls.some(([, options]) => options?.method === 'DELETE')).toBe(false)
  })

  it('moves a story by dropping it into another column', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(() =>
        Promise.resolve(new Response(JSON.stringify([]), { status: 200 })),
      ),
    )
    render(<App />)

    const cardTitle = await screen.findByText('Create a new user')
    const card = cardTitle.closest('article')
    const doneColumnElement = screen.getByRole('heading', { name: 'Done' }).closest('.column')

    expect(card).not.toBeNull()
    expect(doneColumnElement).not.toBeNull()
    if (!(doneColumnElement instanceof HTMLElement)) {
      throw new Error('Done column was not rendered')
    }
    fireEvent.dragStart(card!)
    fireEvent.drop(doneColumnElement)

    expect(within(doneColumnElement).getByText('Create a new user')).toBeInTheDocument()
  })

  it('lets the user dismiss the backend notice', async () => {
    const user = userEvent.setup()
    render(<App />)

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Some backend endpoints are still not implemented yet. Showing demo data locally.',
    )
    await user.click(screen.getByRole('button', { name: 'Dismiss message' }))

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('pings the health endpoint and displays the backend response', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) === '/api/health') {
        return new Response(JSON.stringify({ message: 'Welcome to the Kanban API!' }), {
          status: 200,
        })
      }

      return new Response(JSON.stringify([]), { status: 200 })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Ping backend' }))

    expect(await screen.findByText('Backend responded: Welcome to the Kanban API!')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/health', expect.any(Object))
  })

  it('shows an error when the health endpoint cannot be reached', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Ping backend' }))

    expect(await screen.findByText('Backend ping failed: Backend unavailable')).toBeInTheDocument()
  })

  it('loads and displays work-item JSON returned by the backend', async () => {
    const user = userEvent.setup()
    const workItems = [{
      id: 12,
      featureId: 3,
      title: 'Database story',
      description: 'Loaded from SQL Server',
      stateId: 2,
      state: 'ToDo',
      priorityId: 1,
      priority: 'Essential',
      type: 'UserStory',
      estimatedDays: 2,
      userNote: null,
      parentWorkItemId: null,
      ownerId: 4,
      sprintDone: null,
      sortOrder: 1,
      tasks: [{ id: 20, title: 'Verify database data', done: false }],
    }]
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) === '/api/workitems') {
        return new Response(JSON.stringify(workItems), { status: 200 })
      }

      return new Response(JSON.stringify([]), { status: 200 })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Load database work items' }))

    const result = await screen.findByRole('region', { name: 'Database work items' })
    expect(result).toHaveTextContent('"title": "Database story"')
    expect(result).toHaveTextContent('"done": false')
    expect(fetchMock).toHaveBeenCalledWith('/api/workitems', expect.any(Object))
  })

  it('shows an error when database work items cannot be loaded', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Load database work items' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load database work items: Backend unavailable',
    )
  })
})