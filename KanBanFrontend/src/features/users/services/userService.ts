import { api } from '../../../services/api'
import type { NewUser, User } from '../types/user.types'

const USERS_PATH = '/api/users'

export const userService = {
  getUsers(): Promise<User[]> {
    return api.get<User[]>(USERS_PATH)
  },

  async createUser(user: NewUser, actingUserId: number): Promise<number> {
    const response = await api.post<{ id: number }>(
      `${USERS_PATH}?actingUserId=${encodeURIComponent(actingUserId)}`,
      { id: 0, ...user },
    )
    return response.id
  },

  updateUser(userId: number, user: NewUser, actingUserId: number): Promise<void> {
    return api.put<void>(
      `${USERS_PATH}/${userId}?actingUserId=${encodeURIComponent(actingUserId)}`,
      { id: userId, ...user },
    )
  },

  deleteUser(userId: number, actingUserId: number): Promise<void> {
    return api.delete(
      `${USERS_PATH}/${userId}?actingUserId=${encodeURIComponent(actingUserId)}`,
    )
  },
}
