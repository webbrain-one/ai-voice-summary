/**
 * IndexedDB 任务存储 Composable
 */

import type { IDBPDatabase } from 'idb'
import type { Task, TaskStatus, TranscriptionResult } from '~/types'
import { openDB } from 'idb'

const DB_NAME = 'volcengine_mioji_db'
const DB_VERSION = 1
const STORE_NAME = 'tasks'

let dbPromise: Promise<IDBPDatabase> | null = null

function getDB(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' })
          store.createIndex('status', 'status')
          store.createIndex('createdAt', 'createdAt')
          store.createIndex('localId', 'localId', { unique: true })
        }
      },
    })
  }
  return dbPromise
}

export function useTaskStore() {
  const saveTask = async (task: Task): Promise<void> => {
    const db = await getDB()
    await db.put(STORE_NAME, { ...task, updatedAt: Date.now() })
  }

  const createTask = async (params: {
    id: string
    fileName: string
    fileSize: number
    audioBlob?: Blob
    fileUrl?: string
  }): Promise<Task> => {
    const now = Date.now()
    const task: Task = {
      id: params.id,
      localId: crypto.randomUUID(),
      fileName: params.fileName,
      fileSize: params.fileSize,
      audioBlob: params.audioBlob,
      fileUrl: params.fileUrl,
      status: 'pending',
      progress: 0,
      createdAt: now,
      updatedAt: now,
    }
    await saveTask(task)
    return task
  }

  const getTask = async (id: string): Promise<Task | undefined> => {
    const db = await getDB()
    return db.get(STORE_NAME, id)
  }

  const updateTaskStatus = async (
    id: string,
    status: TaskStatus,
    extra?: { progress?: number, result?: TranscriptionResult, error?: string },
  ): Promise<void> => {
    const task = await getTask(id)
    if (!task)
      return
    task.status = status
    task.updatedAt = Date.now()
    if (extra?.progress !== undefined)
      task.progress = extra.progress
    if (extra?.result)
      task.result = extra.result
    if (extra?.error)
      task.error = extra.error
    await saveTask(task)
  }

  const getPendingTasks = async (): Promise<Task[]> => {
    const db = await getDB()
    const tx = db.transaction(STORE_NAME, 'readonly')
    const index = tx.store.index('status')
    const pending = await index.getAll('pending')
    const processing = await index.getAll('processing')
    return [...pending, ...processing]
  }

  const getAllTasks = async (): Promise<Task[]> => {
    const db = await getDB()
    const all = await db.getAll(STORE_NAME)
    return all.sort((a, b) => b.createdAt - a.createdAt)
  }

  const deleteTask = async (id: string): Promise<void> => {
    const db = await getDB()
    await db.delete(STORE_NAME, id)
  }

  const batchUpdateTasks = async (
    updates: Array<{
      id: string
      status: TaskStatus
      progress?: number
      result?: TranscriptionResult
      error?: string
    }>,
  ): Promise<void> => {
    const db = await getDB()
    const tx = db.transaction(STORE_NAME, 'readwrite')
    for (const update of updates) {
      const task = await tx.store.get(update.id)
      if (task) {
        task.status = update.status
        task.updatedAt = Date.now()
        if (update.progress !== undefined)
          task.progress = update.progress
        if (update.result)
          task.result = update.result
        if (update.error)
          task.error = update.error
        await tx.store.put(task)
      }
    }
    await tx.done
  }

  const clearAllTasks = async (): Promise<void> => {
    const db = await getDB()
    await db.clear(STORE_NAME)
  }

  const updateSpeakerName = async (
    taskId: string,
    speakerId: string,
    name: string,
  ): Promise<void> => {
    const task = await getTask(taskId)
    if (!task)
      return

    if (!task.speakerNames) {
      task.speakerNames = {}
    }
    task.speakerNames[speakerId] = name
    task.updatedAt = Date.now()

    await saveTask(task)
  }

  return {
    saveTask,
    createTask,
    getTask,
    updateTaskStatus,
    updateSpeakerName,
    getPendingTasks,
    getAllTasks,
    deleteTask,
    batchUpdateTasks,
    clearAllTasks,
  }
}
