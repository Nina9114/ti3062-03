import Dexie, { type Table } from 'dexie'

export interface Project {
  id?: number
  name: string
  createdAt: string
  meta?: Record<string, string>
}

export interface ProjectRecord {
  id?: number
  projectId: number
  section: string
  data: Record<string, string>
}

class ProjectDatabase extends Dexie {
  projects!: Table<Project, number>
  records!: Table<ProjectRecord, number>
  constructor() {
    super('ProjectHubDB')
    this.version(1).stores({ projects: '++id, name, createdAt' })
    this.version(2).stores({
      projects: '++id, name, createdAt',
      records: '++id, projectId, section, [projectId+section]'
    })
  }
}
export const db = new ProjectDatabase()
