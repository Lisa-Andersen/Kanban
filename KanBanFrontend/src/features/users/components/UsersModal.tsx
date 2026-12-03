import { useState, type FormEvent } from 'react'
import type { AccessLevel, NewUser, User } from '../types/user.types'

interface UsersModalProps {
  users: User[]
  actingUserId: number | null
  onCreate: (user: NewUser) => Promise<void>
  onUpdate: (userId: number, user: NewUser) => Promise<void>
  onDelete: (userId: number) => Promise<void>
  onClose: () => void
}

const getAccessLevelLabel = (accessLevel: AccessLevel) => {
  if (accessLevel === 1) return 'Admin'
  if (accessLevel === 2) return 'Leader'
  return 'User'
}

export function UsersModal({
  users,
  actingUserId,
  onCreate,
  onUpdate,
  onDelete,
  onClose,
}: UsersModalProps) {
  const [isAddingUser, setIsAddingUser] = useState(false)
  const [name, setName] = useState('')
  const [accessLevel, setAccessLevel] = useState<AccessLevel>(3)
  const [isCreating, setIsCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [editingUserId, setEditingUserId] = useState<number | null>(null)
  const [isUpdating, setIsUpdating] = useState(false)
  const [updateError, setUpdateError] = useState<string | null>(null)
  const [pendingDeleteUser, setPendingDeleteUser] = useState<User | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) {
      setCreateError('Name is required.')
      return
    }

    setCreateError(null)
    setIsCreating(true)

    try {
      await onCreate({ name: trimmedName, accessLevel })
      setName('')
      setAccessLevel(3)
      setIsAddingUser(false)
    } catch (reason) {
      setCreateError(reason instanceof Error ? reason.message : 'Could not create user.')
    } finally {
      setIsCreating(false)
    }
  }

  const confirmDelete = async () => {
    if (!pendingDeleteUser) return

    setDeleteError(null)
    setIsDeleting(true)
    try {
      await onDelete(pendingDeleteUser.id)
      if (editingUserId === pendingDeleteUser.id) setEditingUserId(null)
      setPendingDeleteUser(null)
    } catch (reason) {
      setDeleteError(reason instanceof Error ? reason.message : 'Could not delete user.')
    } finally {
      setIsDeleting(false)
    }
  }

  const update = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (editingUserId === null) return

    const trimmedName = name.trim()
    if (!trimmedName) {
      setUpdateError('Name is required.')
      return
    }

    setUpdateError(null)
    setIsUpdating(true)
    try {
      await onUpdate(editingUserId, { name: trimmedName, accessLevel })
      setEditingUserId(null)
    } catch (reason) {
      setUpdateError(reason instanceof Error ? reason.message : 'Could not update user.')
    } finally {
      setIsUpdating(false)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="modal users-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="users-modal-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <p className="eyebrow">User management</p>
            <h2 id="users-modal-title">Users</h2>
          </div>
          <button className="close-button" type="button" aria-label="Close" onClick={onClose}>×</button>
        </div>

        {isAddingUser && (
          <form onSubmit={create}>
            <h3 className="users-form-title">Add a user</h3>
            <label>
              Name
              <input
                required
                maxLength={100}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Enter the user's name"
              />
            </label>
            <label>
              Access level
              <select
                value={accessLevel}
                onChange={(event) => setAccessLevel(event.target.value === '2' ? 2 : 3)}
              >
                <option value={3}>User</option>
                <option value={2}>Leader</option>
              </select>
            </label>
            {actingUserId === null && (
              <p className="form-error" role="alert">
                A loaded Admin account is required to create users.
              </p>
            )}
            {createError && <p className="form-error" role="alert">{createError}</p>}
            <div className="modal-actions">
              <button
                className="button ghost"
                type="button"
                onClick={() => {
                  setIsAddingUser(false)
                  setCreateError(null)
                }}
              >
                Cancel adding
              </button>
              <button
                className="button primary"
                type="submit"
                disabled={isCreating || actingUserId === null}
              >
                {isCreating ? 'Creating...' : 'Create User'}
              </button>
            </div>
          </form>
        )}

        <section className="users-section" aria-label="Existing users">
          <div className="users-section-header">
            <h3>Existing users</h3>
            {!isAddingUser && (
              <button
                className="button primary"
                type="button"
                onClick={() => {
                  setCreateError(null)
                  setEditingUserId(null)
                  setName('')
                  setAccessLevel(3)
                  setIsAddingUser(true)
                }}
              >
                Add User
              </button>
            )}
          </div>

          {users.length === 0 ? (
            <p className="users-empty">No users have been loaded.</p>
          ) : (
            <ul className="users-list">
              {users.map((user) => (
                <li className="user-row" key={user.id}>
                  <div className="user-row-main">
                    <div className="user-summary">
                      <strong>{user.name}</strong>
                      <span>{getAccessLevelLabel(user.accessLevel)} · ID {user.id}</span>
                    </div>
                    <div className="user-row-actions">
                      <button
                        className="button ghost"
                        type="button"
                        aria-label={editingUserId === user.id
                          ? `Editing ${user.name}`
                          : `Update ${user.name}`}
                        disabled={
                          user.id === actingUserId ||
                          user.accessLevel <= 1 ||
                          isUpdating ||
                          isDeleting ||
                          editingUserId === user.id
                        }
                        onClick={() => {
                          setIsAddingUser(false)
                          setName(user.name)
                          setAccessLevel(user.accessLevel === 2 ? 2 : 3)
                          setUpdateError(null)
                          setEditingUserId(user.id)
                        }}
                      >
                        {editingUserId === user.id ? 'Editing' : 'Update'}
                      </button>
                      <button
                        className="button secondary"
                        type="button"
                        aria-label={`Delete ${user.name}`}
                        title={user.id === actingUserId ? 'The acting Admin cannot delete itself.' : undefined}
                        disabled={user.id === actingUserId || user.accessLevel <= 1 || isDeleting || isUpdating}
                        onClick={() => {
                          setDeleteError(null)
                          setPendingDeleteUser(user)
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                  {editingUserId === user.id && (
                    <form className="user-edit-form" onSubmit={update}>
                      <label>
                        Name
                        <input
                          aria-label={`Name for ${user.name}`}
                          required
                          maxLength={100}
                          value={name}
                          onChange={(event) => setName(event.target.value)}
                        />
                      </label>
                      <label>
                        Access level
                        <select
                          aria-label={`Access level for ${user.name}`}
                          value={accessLevel}
                          onChange={(event) => setAccessLevel(event.target.value === '2' ? 2 : 3)}
                        >
                          <option value={3}>User</option>
                          <option value={2}>Leader</option>
                        </select>
                      </label>
                      {updateError && <p className="form-error" role="alert">{updateError}</p>}
                      <div className="modal-actions">
                        <button
                          className="button ghost"
                          type="button"
                          disabled={isUpdating}
                          onClick={() => {
                            setEditingUserId(null)
                            setUpdateError(null)
                          }}
                        >
                          Cancel
                        </button>
                        <button className="button primary" type="submit" disabled={isUpdating}>
                          {isUpdating ? 'Saving...' : 'Save changes'}
                        </button>
                      </div>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

      </section>
      {pendingDeleteUser && (
        <div
          className="confirmation-backdrop"
          role="presentation"
          onMouseDown={(event) => event.stopPropagation()}
        >
          <section
            className="confirmation-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-user-title"
            aria-describedby="delete-user-description"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <h2 id="delete-user-title">Delete user?</h2>
            <p id="delete-user-description">
              Delete &quot;{pendingDeleteUser.name}&quot;? Any work items assigned to this user will become unassigned.
            </p>
            {deleteError && <p className="form-error" role="alert">{deleteError}</p>}
            <div className="modal-actions">
              <button
                className="button ghost"
                type="button"
                disabled={isDeleting}
                onClick={() => setPendingDeleteUser(null)}
              >
                Cancel
              </button>
              <button
                className="button danger"
                type="button"
                disabled={isDeleting}
                onClick={confirmDelete}
              >
                {isDeleting ? 'Deleting...' : 'Delete User'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
