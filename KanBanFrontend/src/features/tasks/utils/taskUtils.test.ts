import { describe, expect, it } from 'vitest'
import { createTasks, uniqueTaskTitles } from './taskUtils'

describe('taskUtils', () => {
  it('trims task titles, removes blank lines, and deduplicates titles', () => {
    expect(uniqueTaskTitles('  First task \n\nSecond task\nFirst task\n  ')).toEqual([
      'First task',
      'Second task',
    ])
  })

  it('preserves task IDs and completion when titles are retained', () => {
    const existing = [
      { id: 10, title: 'Completed task', completed: true },
      { id: 11, title: 'Open task', completed: false },
    ]

    expect(createTasks('Open task\nNew task\nCompleted task', existing)).toEqual([
      existing[1],
      { id: expect.any(Number), title: 'New task', completed: false },
      existing[0],
    ])
  })
})
