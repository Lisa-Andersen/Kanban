import { useState } from 'react'
import '../App.css'
import { KanbanBoard } from '../features/boards/components/KanbanBoard'
import { useBoard } from '../features/boards/hooks/useBoard'
import { StoryFormModal } from '../features/stories/components/StoryFormModal'
import { useStories } from '../features/stories/hooks/useStories'
import { useTasks } from '../features/tasks/hooks/useTasks'
import { boardService } from '../features/boards/services/boardService'
import { healthService } from '../services/healthService'
import type { WorkItemDto } from '../types/api.types'
import { useUsers } from '../features/users/hooks/useUsers'
import { UsersModal } from '../features/users/components/UsersModal'

function App() {
  const [isUsersOpen, setIsUsersOpen] = useState(false)
  const [isPingingBackend, setIsPingingBackend] = useState(false)
  const [healthMessage, setHealthMessage] = useState<string | null>(null)
  const [isLoadingWorkItems, setIsLoadingWorkItems] = useState(false)
  const [databaseWorkItems, setDatabaseWorkItems] = useState<WorkItemDto[] | null>(null)
  const [workItemsError, setWorkItemsError] = useState<string | null>(null)
  const {
    items,
    setItems,
    loading,
    backendMessage,
    setBackendMessage,
    moveItem,
  } = useBoard()
  const {
    users,
    loadError,
    createUser,
    updateUser,
    deleteUser: deleteUserRequest,
  } = useUsers()
  const stories = useStories(items, setItems, setBackendMessage, users)
  const { toggleTask } = useTasks(items, setItems, setBackendMessage)

  const pingBackend = async () => {
    setIsPingingBackend(true)
    setHealthMessage(null)

    try {
      const message = await healthService.check()
      setHealthMessage(`Backend responded: ${message}`)
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unknown error'
      setHealthMessage(`Backend ping failed: ${detail}`)
    } finally {
      setIsPingingBackend(false)
    }
  }

  const loadWorkItems = async () => {
    setIsLoadingWorkItems(true)
    setDatabaseWorkItems(null)
    setWorkItemsError(null)

    try {
      setDatabaseWorkItems(await boardService.getWorkItems())
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unknown error'
      setWorkItemsError(`Could not load database work items: ${detail}`)
    } finally {
      setIsLoadingWorkItems(false)
    }
  }

  const deleteUser = async (userId: number) => {
    await deleteUserRequest(userId)
    setItems((current) => current.map((item) =>
      item.ownerId === userId ? { ...item, ownerId: null } : item,
    ))
  }

  return (
    <main className="kanban-app">
      <header className="topbar">
        <div>
          <p className="eyebrow">Project workspace</p>
          <h1>Kanban Board test</h1>
        </div>
        <div className="header-actions">
          <button
            className="button ghost"
            type="button"
            onClick={pingBackend}
            disabled={isPingingBackend}
          >
            {isPingingBackend ? 'Pinging backend...' : 'Ping backend'}
          </button>
          <button
            className="button ghost"
            type="button"
            onClick={loadWorkItems}
            disabled={isLoadingWorkItems}
          >
            {isLoadingWorkItems ? 'Loading work items...' : 'Load database work items'}
          </button>
          <button className="button success" type="button" onClick={() => setIsUsersOpen(true)}>
            Users
          </button>
          <button className="button primary" type="button" onClick={() => stories.openForm()}>
            New User Story
          </button>
        </div>
      </header>

      {healthMessage && (
        <p className="health-status" role="status" aria-live="polite">
          {healthMessage}
        </p>
      )}

      {loadError && <p className="work-items-error" role="alert">{loadError}</p>}
      {workItemsError && <p className="work-items-error" role="alert">{workItemsError}</p>}
      {databaseWorkItems && (
        <section className="database-work-items" aria-label="Database work items">
          <h2>Work items returned by the backend</h2>
          <pre>{JSON.stringify(databaseWorkItems, null, 2)}</pre>
        </section>
      )}

      {backendMessage && (
        <div className="notice" role="status">
          {backendMessage}
          <button type="button" aria-label="Dismiss message" onClick={() => setBackendMessage(null)}>×</button>
        </div>
      )}

      {loading ? (
        <p className="loading">Loading board...</p>
      ) : (
        <KanbanBoard
          items={items}
          users={users}
          onMove={moveItem}
          onEditStory={stories.openEditForm}
          onToggleTask={toggleTask}
          onPriorityChange={stories.changePriority}
          updatingPriorityIds={stories.updatingPriorityIds}
        />
      )}

      {stories.form && (
        <StoryFormModal
          form={stories.form}
          onFormChange={stories.changeFormType}
          draft={stories.draft}
          setDraft={stories.setDraft}
          editingStoryId={stories.editingStoryId}
          editingItem={items.find((item) => item.id === stories.editingStoryId) ?? null}
          items={items}
          users={users}
          onDeleteItem={stories.deleteItem}
          onClose={stories.closeForm}
          onSubmit={stories.submitStory}
        />
      )}
      {isUsersOpen && (
        <UsersModal
          users={users}
          actingUserId={users.find((user) => user.accessLevel === 1)?.id ?? null}
          onCreate={createUser}
          onUpdate={updateUser}
          onDelete={deleteUser}
          onClose={() => setIsUsersOpen(false)}
        />
      )}
    </main>
  )
}

export default App
