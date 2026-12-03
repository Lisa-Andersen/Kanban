export type AccessLevel = 1 | 2 | 3

export interface User {
  id: number
  name: string
  accessLevel: AccessLevel
}

export type NewUser = Omit<User, 'id'>
