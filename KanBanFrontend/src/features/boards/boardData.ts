import type { KanbanItem } from '../stories/types/story.types'

export const initialItems: KanbanItem[] = [
  {
    id: 1,
    type: 'user-story',
    title: 'Create a new user',
    description: 'As a user, I want to create an account so I can save my boards.',
    tasks: [
      { id: 1, title: 'Build registration form', completed: true },
      { id: 2, title: 'Add validation', completed: false },
      { id: 3, title: 'Connect the form to the API', completed: false },
    ],
    responsible: 'Anna',
    estimation: 5,
    columnId: 'backlog',
  },
  {
    id: 2,
    type: 'user-story',
    title: 'Filter Kanban cards',
    description: 'As a user, I want to filter cards so I can quickly find tasks.',
    tasks: [
      { id: 4, title: 'Add search field', completed: true },
      { id: 5, title: 'Implement filter logic', completed: false },
    ],
    responsible: 'Mikkel',
    estimation: 3,
    columnId: 'in-progress',
  },
  {
    id: 3,
    type: 'bug',
    title: 'Card disappears after refresh',
    description: 'A moved card returns to its previous column after the page is reloaded.',
    responsible: 'Sara',
    estimation: 2,
    relatedUserStoryId: 2,
    columnId: 'qa-test',
  },
]
