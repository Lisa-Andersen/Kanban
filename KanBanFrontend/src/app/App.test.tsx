import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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
    await user.clear(within(dialog).getByLabelText('Estimate'))
    await user.type(within(dialog).getByLabelText('Estimate'), '8')
    await user.click(within(dialog).getByRole('button', { name: 'Create User Story' }))

    expect(await screen.findByText('Payment flow')).toBeInTheDocument()
    expect(screen.getByText('Add button')).toBeInTheDocument()
  })

  it('creates a user story through the backend when the request succeeds', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) === '/api/workitems' && init?.method === 'POST') {
        return new Response(JSON.stringify({ id: 42 }), { status: 201 })
      }

      return new Response(JSON.stringify([]), { status: 200 })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)

    await user.click(await screen.findByRole('button', { name: 'New User Story' }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText('Title'), 'Backend story')
    await user.type(within(dialog).getByLabelText('Description'), 'Saved remotely')
    await user.click(within(dialog).getByRole('button', { name: 'Create User Story' }))

    expect(await screen.findByText('Backend story')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/workitems',
      expect.objectContaining({ method: 'POST' }),
    )
    const createCall = fetchMock.mock.calls.find(
      ([input, init]) => String(input) === '/api/workitems' && init?.method === 'POST',
    )
    expect(JSON.parse(String(createCall?.[1]?.body)).ownerId).toBeNull()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('saves priority changes for user stories and bugs to the backend', async () => {
    const user = userEvent.setup()
    const workItems = [
      {
        id: 21,
        featureId: 4,
        title: 'Prioritized story',
        description: 'A story that needs a clear priority',
        stateId: 1,
        state: 'Backlog',
        priorityId: 3,
        priority: 'Medium',
        type: 'UserStory',
        estimatedDays: 2,
        userNote: 'Preserved note',
        parentWorkItemId: null,
        ownerId: 7,
        sprintDone: null,
        sortOrder: 0,
        tasks: [{ id: 31, title: 'Keep task data', done: false }],
      },
      {
        id: 22,
        featureId: null,
        title: 'Prioritized bug',
        description: 'A bug that needs a clear priority',
        stateId: 2,
        state: 'ToDo',
        priorityId: 4,
        priority: 'Low',
        type: 'Bug',
        estimatedDays: 1,
        userNote: null,
        parentWorkItemId: 21,
        ownerId: null,
        sprintDone: null,
        sortOrder: 0,
        tasks: [],
      },
    ]
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) === '/api/workitems' && !init?.method) {
        return new Response(JSON.stringify(workItems), { status: 200 })
      }
      if (String(input) === '/api/workitems/21' && init?.method === 'PUT') {
        return new Response(null, { status: 204 })
      }
      if (String(input) === '/api/workitems/22' && init?.method === 'PUT') {
        return new Response(null, { status: 204 })
      }
      return new Response(JSON.stringify([]), { status: 200 })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)

    const priority = await screen.findByLabelText('Priority for Prioritized story')
    expect(priority).toHaveValue('3')
    await user.selectOptions(priority, '1')

    await waitFor(() => expect(priority).toHaveValue('1'))
    const updateCall = fetchMock.mock.calls.find(
      ([input, init]) => String(input) === '/api/workitems/21' && init?.method === 'PUT',
    )
    expect(updateCall).toBeDefined()
    expect(JSON.parse(String(updateCall?.[1]?.body))).toMatchObject({
      priorityId: 1,
      priority: 'Essential',
      title: 'Prioritized story',
      featureId: 4,
      ownerId: 7,
      userNote: 'Preserved note',
      tasks: [{ id: 31, title: 'Keep task data', done: false }],
    })

    const bugPriority = screen.getByLabelText('Priority for Prioritized bug')
    expect(bugPriority).toHaveValue('4')
    await user.selectOptions(bugPriority, '2')
    await waitFor(() => expect(bugPriority).toHaveValue('2'))
    const bugUpdateCall = fetchMock.mock.calls.find(
      ([input, init]) => String(input) === '/api/workitems/22' && init?.method === 'PUT',
    )
    expect(JSON.parse(String(bugUpdateCall?.[1]?.body))).toMatchObject({
      priorityId: 2,
      priority: 'High',
      type: 'Bug',
      parentWorkItemId: 21,
    })
  })

  it('only offers owner IDs already present on loaded work items', async () => {
    const user = userEvent.setup()
    const existingWorkItem = {
      id: 8,
      featureId: null,
      title: 'Existing story',
      description: 'Existing description',
      stateId: 1,
      state: 'Backlog',
      priorityId: 3,
      priority: 'Medium',
      type: 'UserStory',
      estimatedDays: 2,
      userNote: null,
      parentWorkItemId: null,
      ownerId: 7,
      sprintDone: null,
      sortOrder: 0,
      tasks: [],
    }
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) === '/api/workitems' && init?.method === 'POST') {
        return new Response(JSON.stringify({ id: 9 }), { status: 201 })
      }
      if (String(input) === '/api/users') {
        return new Response(JSON.stringify([{ id: 7, name: 'Taylor', accessLevel: 3 }]), { status: 200 })
      }
      return new Response(JSON.stringify([existingWorkItem]), { status: 200 })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)

    await user.click(await screen.findByRole('button', { name: 'New User Story' }))
    const dialog = screen.getByRole('dialog')
    const ownerSelect = within(dialog).getByLabelText('Owner ID (optional)')
    expect(within(ownerSelect).getByRole('option', { name: 'Taylor (User #7)' })).toBeInTheDocument()
    expect(within(ownerSelect).queryByRole('option', { name: 'User #99' })).not.toBeInTheDocument()
    await user.selectOptions(ownerSelect, '7')
    await user.type(within(dialog).getByLabelText('Title'), 'Owned story')
    await user.type(within(dialog).getByLabelText('Description'), 'Assigned using a known owner')
    await user.click(within(dialog).getByRole('button', { name: 'Create User Story' }))

    const createCall = fetchMock.mock.calls.find(
      ([input, init]) => String(input) === '/api/workitems' && init?.method === 'POST',
    )
    expect(JSON.parse(String(createCall?.[1]?.body)).ownerId).toBe(7)
  })

  it('creates a user from the users modal and makes it available as a story owner', async () => {
    const user = userEvent.setup()
    const admin = { id: 1, name: 'Admin', accessLevel: 1 }
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) === '/api/users' && !init?.method) {
        return new Response(JSON.stringify([admin]), { status: 200 })
      }
      if (String(input) === '/api/users?actingUserId=1' && init?.method === 'POST') {
        return new Response(JSON.stringify({ id: 12 }), { status: 201 })
      }
      if (String(input) === '/api/workitems' && init?.method === 'POST') {
        return new Response(JSON.stringify({ id: 42 }), { status: 201 })
      }
      return new Response(JSON.stringify([]), { status: 200 })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)

    await user.click(await screen.findByRole('button', { name: 'Users' }))
    const userDialog = screen.getByRole('dialog')
    await user.click(within(userDialog).getByRole('button', { name: 'Add User' }))
    const createUserButton = within(userDialog).getByRole('button', { name: 'Create User' })
    const cancelAddingButton = within(userDialog).getByRole('button', { name: 'Cancel adding' })
    expect(cancelAddingButton.parentElement).toBe(createUserButton.parentElement)
    await user.type(within(userDialog).getByLabelText('Name'), 'Taylor')
    await user.click(createUserButton)

    expect(await within(userDialog).findByText('Taylor')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/users?actingUserId=1',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ id: 0, name: 'Taylor', accessLevel: 3 }),
      }),
    )

    await user.click(within(userDialog).getByRole('button', { name: 'Close' }))
    await user.click(screen.getByRole('button', { name: 'New User Story' }))
    const storyDialog = screen.getByRole('dialog')
    const ownerSelect = within(storyDialog).getByLabelText('Owner ID (optional)')
    expect(within(ownerSelect).getByRole('option', { name: 'Taylor (User #12)' })).toBeInTheDocument()
    await user.selectOptions(ownerSelect, '12')
    await user.type(within(storyDialog).getByLabelText('Title'), 'Owned story')
    await user.type(within(storyDialog).getByLabelText('Description'), 'Assigned to Taylor')
    await user.click(within(storyDialog).getByRole('button', { name: 'Create User Story' }))

    const storyCreateCall = fetchMock.mock.calls.find(
      ([input, init]) => String(input) === '/api/workitems' && init?.method === 'POST',
    )
    expect(JSON.parse(String(storyCreateCall?.[1]?.body)).ownerId).toBe(12)
  })

  it('updates a user in the users modal and refreshes the assigned name', async () => {
    const user = userEvent.setup()
    const admin = { id: 1, name: 'Admin', accessLevel: 1 }
    const existingUser = { id: 12, name: 'Taylor', accessLevel: 3 }
    const story = {
      id: 8,
      featureId: null,
      title: 'Owned story',
      description: 'Assigned to Taylor',
      stateId: 1,
      state: 'Backlog',
      priorityId: 3,
      priority: 'Medium',
      type: 'UserStory',
      estimatedDays: 2,
      userNote: null,
      parentWorkItemId: null,
      ownerId: 12,
      sprintDone: null,
      sortOrder: 0,
      tasks: [],
    }
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) === '/api/users' && !init?.method) {
        return new Response(JSON.stringify([admin, existingUser]), { status: 200 })
      }
      if (String(input) === '/api/workitems' && !init?.method) {
        return new Response(JSON.stringify([story]), { status: 200 })
      }
      return new Response(null, { status: 204 })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)

    expect(await screen.findByText('Taylor')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Users' }))
    const usersDialog = screen.getByRole('dialog')
    await user.click(within(usersDialog).getByRole('button', { name: 'Update Taylor' }))
    await user.clear(within(usersDialog).getByRole('textbox', { name: 'Name for Taylor' }))
    await user.type(within(usersDialog).getByRole('textbox', { name: 'Name for Taylor' }), 'Jordan')
    await user.selectOptions(
      within(usersDialog).getByLabelText('Access level for Taylor'),
      '2',
    )
    await user.click(within(usersDialog).getByRole('button', { name: 'Save changes' }))

    expect(await within(usersDialog).findByText('Jordan')).toBeInTheDocument()
    const updatedCard = screen.getByRole('article', { name: 'Open Owned story for editing' })
    expect(within(updatedCard).getByText('Jordan')).toBeInTheDocument()
    expect(within(usersDialog).getByText('Leader · ID 12')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/users/12?actingUserId=1',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ id: 12, name: 'Jordan', accessLevel: 2 }),
      }),
    )
  })

  it('cancels user edits without sending an update', async () => {
    const user = userEvent.setup()
    const users = [
      { id: 1, name: 'Admin', accessLevel: 1 },
      { id: 12, name: 'Taylor', accessLevel: 3 },
    ]
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) === '/api/users' && !init?.method) {
        return new Response(JSON.stringify(users), { status: 200 })
      }
      return new Response(JSON.stringify([]), { status: 200 })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)

    await user.click(await screen.findByRole('button', { name: 'Users' }))
    const usersDialog = screen.getByRole('dialog')
    await user.click(within(usersDialog).getByRole('button', { name: 'Update Taylor' }))
    const nameInput = within(usersDialog).getByRole('textbox', { name: 'Name for Taylor' })
    await user.clear(nameInput)
    await user.type(nameInput, 'Unsaved name')
    await user.click(within(usersDialog).getByRole('button', { name: 'Cancel' }))

    expect(within(usersDialog).getByText('Taylor')).toBeInTheDocument()
    expect(within(usersDialog).queryByText('Unsaved name')).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false)
  })

  it('lists users and deletes a user after confirmation, unassigning their work items', async () => {
    const user = userEvent.setup()
    const story = {
      id: 8,
      featureId: null,
      title: 'Owned story',
      description: 'Assigned to Taylor',
      stateId: 1,
      state: 'Backlog',
      priorityId: 3,
      priority: 'Medium',
      type: 'UserStory',
      estimatedDays: 2,
      userNote: null,
      parentWorkItemId: null,
      ownerId: 12,
      sprintDone: null,
      sortOrder: 0,
      tasks: [],
    }
    const users = [
      { id: 1, name: 'Admin', accessLevel: 1 },
      { id: 12, name: 'Taylor', accessLevel: 3 },
    ]
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) === '/api/users' && !init?.method) {
        return new Response(JSON.stringify(users), { status: 200 })
      }
      if (String(input) === '/api/workitems' && !init?.method) {
        return new Response(JSON.stringify([story]), { status: 200 })
      }
      if (String(input) === '/api/users/12?actingUserId=1' && init?.method === 'DELETE') {
        return new Response(null, { status: 204 })
      }
      return new Response(JSON.stringify([]), { status: 200 })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)

    expect(await screen.findByText('Taylor')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Users' }))
    const usersDialog = screen.getByRole('dialog')
    expect(within(usersDialog).getByText('Admin')).toBeInTheDocument()
    expect(within(usersDialog).getByText('Taylor')).toBeInTheDocument()
    expect(within(usersDialog).getByRole('button', { name: 'Delete Admin' })).toBeDisabled()
    await user.click(within(usersDialog).getByRole('button', { name: 'Delete Taylor' }))

    const confirmation = screen.getByRole('alertdialog')
    expect(confirmation).toHaveTextContent(
      'Any work items assigned to this user will become unassigned.',
    )
    await user.click(within(confirmation).getByRole('button', { name: 'Delete User' }))

    expect(await screen.findByText('Unassigned')).toBeInTheDocument()
    expect(within(usersDialog).queryByText('Taylor')).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/users/12?actingUserId=1',
      expect.objectContaining({ method: 'DELETE' }),
    )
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

  it('lets an item with no estimate be edited without assigning one', async () => {
    const user = userEvent.setup()
    const workItem = {
      id: 17,
      featureId: null,
      title: 'Unestimated story',
      description: 'No estimate assigned',
      stateId: 1,
      state: 'Backlog',
      priorityId: 3,
      priority: 'Medium',
      type: 'UserStory',
      estimatedDays: null,
      userNote: null,
      parentWorkItemId: null,
      ownerId: null,
      sprintDone: null,
      sortOrder: 0,
      tasks: [],
    }
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) === '/api/workitems' && !init?.method) {
        return new Response(JSON.stringify([workItem]), { status: 200 })
      }
      return new Response(null, { status: 204 })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)

    await user.click(await screen.findByRole('article', { name: 'Open Unestimated story for editing' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByLabelText('Estimate')).toHaveValue(null)
    await user.clear(within(dialog).getByLabelText('Title'))
    await user.type(within(dialog).getByLabelText('Title'), 'Still unestimated')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('Still unestimated')).toBeInTheDocument()
    const updateCall = fetchMock.mock.calls.find(
      ([input, init]) => String(input) === '/api/workitems/17' && init?.method === 'PUT',
    )
    expect(updateCall).toBeDefined()
    expect(JSON.parse(String(updateCall?.[1]?.body))).toMatchObject({
      title: 'Still unestimated',
      estimatedDays: null,
    })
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

    expect(await screen.findByText(/Could not delete the work item from the backend/)).toBeInTheDocument()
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

    expect(await screen.findByText(/Could not delete the work item from the backend/)).toBeInTheDocument()
    expect(screen.queryByText('Card disappears after refresh')).not.toBeInTheDocument()
    expect(screen.getByText('Filter Kanban cards')).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledWith('/api/workitems/3', expect.objectContaining({
      method: 'DELETE',
    }))
  })

  it('prevents deleting a user story while a bug is linked to it', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(await screen.findByRole('article', { name: 'Open Filter Kanban cards for editing' }))
    const editDialog = screen.getByRole('dialog')
    await user.click(within(editDialog).getByRole('button', { name: 'Delete' }))

    const confirmation = screen.getByRole('alertdialog')
    expect(within(confirmation).getByRole('alert')).toHaveTextContent(
      'Delete the linked Bug User Stories before deleting this User Story.',
    )
    expect(within(confirmation).getByRole('button', { name: 'Delete' })).toBeDisabled()
    expect(vi.mocked(fetch).mock.calls.some(([input, options]) =>
      input === '/api/workitems/2' && options?.method === 'DELETE',
    )).toBe(false)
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
    expect(screen.queryByText(/Could not delete the work item from the backend/)).not.toBeInTheDocument()
    expect(vi.mocked(fetch).mock.calls.some(([, options]) => options?.method === 'DELETE')).toBe(false)
  })

  it('moves a story by dropping it into another column', async () => {
    const initialWorkItem = {
      id: 1,
      featureId: null,
      title: 'Create a new user',
      description: 'As a user, I want to create an account so I can save my boards.',
      stateId: 1,
      state: 'Backlog',
      priorityId: 3,
      priority: 'Medium',
      type: 'UserStory',
      estimatedDays: 5,
      userNote: null,
      parentWorkItemId: null,
      ownerId: null,
      sprintDone: null,
      sortOrder: 0,
      tasks: [],
    }
    vi.stubGlobal('fetch', vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) === '/api/workitems' && init?.method === 'GET') {
        return Promise.resolve(new Response(JSON.stringify([initialWorkItem]), { status: 200 }))
      }
      return Promise.resolve(new Response(null, { status: 204 }))
    }))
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
    expect(fetch).toHaveBeenCalledWith('/api/workitems/1/move', expect.objectContaining({
      method: 'PUT',
      body: expect.stringContaining('"sortOrder":0'),
    }))
  })

  it('lets the user dismiss the backend notice', async () => {
    const user = userEvent.setup()
    render(<App />)

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Could not load work items from the backend (Backend unavailable). Showing demo data locally.',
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

    expect(await screen.findByText('Could not load database work items: Backend unavailable')).toHaveAttribute('role', 'alert')
  })
})