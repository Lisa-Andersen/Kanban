import { api } from '../../../services/api'
import type { BugUserStory, KanbanItem, UserStory } from '../types/story.types'

const USER_STORIES_PATH = '/api/userstories'
const BUG_USER_STORIES_PATH = '/api/buguserstories'
const WORK_ITEMS_PATH = '/api/workitems'

export const storyService = {
  async createUserStory(story: Omit<UserStory, 'id' | 'type'>): Promise<UserStory> {
    return api.post<UserStory>(USER_STORIES_PATH, story)
  },

  async createBugStory(story: Omit<BugUserStory, 'id' | 'type'>): Promise<BugUserStory> {
    return api.post<BugUserStory>(BUG_USER_STORIES_PATH, story)
  },

  async updateUserStory(story: UserStory): Promise<UserStory> {
    return api.put<UserStory>(`${USER_STORIES_PATH}/${story.id}`, story)
  },

  async updateBugStory(story: BugUserStory): Promise<BugUserStory> {
    return api.put<BugUserStory>(`${BUG_USER_STORIES_PATH}/${story.id}`, story)
  },

  async deleteItem(item: KanbanItem): Promise<void> {
    return api.delete(`${WORK_ITEMS_PATH}/${item.id}`)
  },
}
