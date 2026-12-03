import { useEffect, useState } from 'react'
import { userService } from '../services/userService'
import type { NewUser, User } from '../types/user.types'

export function useUsers() {
  const [users, setUsers] = useState<User[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    userService.getUsers()
      .then((loadedUsers) => {
        if (!Array.isArray(loadedUsers)) {
          throw new Error('The users endpoint returned an invalid response.')
        }
        if (!cancelled) setUsers(loadedUsers)
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          const detail = error instanceof Error ? error.message : 'Unknown error'
          setLoadError(`Could not load users from the backend (${detail}).`)
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  const createUser = async (user: NewUser): Promise<void> => {
    const actingAdmin = users.find((candidate) => candidate.accessLevel === 1)
    if (!actingAdmin) {
      throw new Error('Cannot create a user because no Admin account was loaded from the backend.')
    }

    const id = await userService.createUser(user, actingAdmin.id)
    setUsers((current) => [...current, { ...user, id }])
    setLoadError(null)
  }

  const updateUser = async (userId: number, user: NewUser): Promise<void> => {
    const actingAdmin = users.find((candidate) => candidate.accessLevel === 1)
    if (!actingAdmin) {
      throw new Error('Cannot update a user because no Admin account was loaded from the backend.')
    }

    await userService.updateUser(userId, user, actingAdmin.id)
    setUsers((current) => current.map((candidate) =>
      candidate.id === userId ? { ...candidate, ...user } : candidate,
    ))
  }

  const deleteUser = async (userId: number): Promise<void> => {
    const actingAdmin = users.find((candidate) => candidate.accessLevel === 1)
    if (!actingAdmin) {
      throw new Error('Cannot delete a user because no Admin account was loaded from the backend.')
    }

    await userService.deleteUser(userId, actingAdmin.id)
    setUsers((current) => current.filter((user) => user.id !== userId))
  }

  return {
    users,
    loadError,
    createUser,
    updateUser,
    deleteUser,
  }
}
