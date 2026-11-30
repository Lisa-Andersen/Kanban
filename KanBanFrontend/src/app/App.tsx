import { useState } from 'react'
import '../App.css'
import { KanbanBoard } from '../features/boards/components/KanbanBoard'
import { useBoard } from '../features/boards/hooks/useBoard'
import { StoryFormModal } from '../features/stories/components/StoryFormModal'
import { useStories } from '../features/stories/hooks/useStories'
import { useTasks } from '../features/tasks/hooks/useTasks'
import { healthService } from '../services/healthService'

function App() {
  const [isPingingBackend, setIsPingingBackend] = useState(false)
  const [healthMessage, setHealthMessage] = useState<string | null>(null)
  const {
    items,
    setItems,
    loading,
    backendMessage,
    setBackendMessage,
    moveItem,
  } = useBoard()
  const stories = useStories(items, setItems, setBackendMessage)
  const { toggleTask } = useTasks(setItems)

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

  return (
    <main className="kanban-app">
      <header className="topbar">
        <div>
          <p className="eyebrow">Project workspace</p>
          <h1>Kanban Board</h1>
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
          <button className="button secondary" type="button" onClick={() => stories.openForm('bug')}>
            + New Bug
          </button>
          <button className="button primary" type="button" onClick={() => stories.openForm('user')}>
            + New User Story
          </button>
        </div>
      </header>

      {healthMessage && (
        <p className="health-status" role="status" aria-live="polite">
          {healthMessage}
        </p>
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
          onMove={moveItem}
          onEditStory={stories.openEditForm}
          onToggleTask={toggleTask}
        />
      )}

      {stories.form && (
        <StoryFormModal
          form={stories.form}
          draft={stories.draft}
          setDraft={stories.setDraft}
          editingStoryId={stories.editingStoryId}
          items={items}
          onClose={stories.closeForm}
          onSubmit={stories.submitStory}
        />
      )}
    </main>
  )
}

export default App
