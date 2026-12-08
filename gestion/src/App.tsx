import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { LayoutDashboard, FolderOpen, CalendarDays, ClipboardList, Cloud, ShieldCheck, Network, BookOpen, Images, FlaskConical, TriangleAlert, FileText, Settings, Plus, Layers, Trash2 } from 'lucide-react'
import { db } from './projectStore'
import { Planning, ProjectSettings, Dashboard } from './Planning'
import { Records } from './Records'
import { groups } from './recordSchemas'
import { DocumentTools } from './DocumentTools'
import './App.css'
import './workspace.css'

const modules = [
  { name: 'Mis proyectos', icon: FolderOpen },
  { name: 'Panel de control', icon: LayoutDashboard },
  { name: 'Planificación', icon: CalendarDays },
  { name: 'Problemática', icon: FileText },
  { name: 'Requerimientos', icon: ClipboardList },
  { name: 'Análisis cloud', icon: Cloud },
  { name: 'Topología', icon: Network },
  { name: 'Controles NIST', icon: ShieldCheck },
  { name: 'Bitácora', icon: BookOpen },
  { name: 'Evidencias', icon: Images },
  { name: 'Pruebas técnicas', icon: FlaskConical },
  { name: 'Riesgos y mejoras', icon: TriangleAlert },
  { name: 'Generador PDF', icon: FileText },
  { name: 'Configuración', icon: Settings }
]

function App() {
  const [module, setModule] = useState('Mis proyectos')
  const [name, setName] = useState('')
  const [selectedId, setSelectedId] = useState<number>()
  const [error, setError] = useState('')
  const projects = useLiveQuery(() => db.projects.toArray()) ?? []
  const currentProject = projects.find(p => p.id === selectedId) ?? projects[0]
  const projectId = currentProject?.id
  const queriedRecords = useLiveQuery(async () => {
    if (projectId === undefined) return []
    return await db.records.where('projectId').equals(projectId).toArray()
  }, [projectId])
  const records = (queriedRecords ?? []).filter(r => r.projectId === projectId)

  async function createProject() {
    if (!name.trim()) return
    setError('')
    try {
      const id = await db.projects.add({ name: name.trim(), createdAt: new Date().toISOString() })
      setSelectedId(id); setName(''); setModule('Panel de control')
    } catch { setError('No se pudo crear el proyecto.') }
  }
  async function deleteProject(id: number) {
    if (!window.confirm('¿Eliminar este proyecto y todos sus registros? Esta acción no se puede deshacer.')) return
    try {
      await db.transaction('rw', db.projects, db.records, async () => {
        await db.records.where('projectId').equals(id).delete()
        await db.projects.delete(id)
      })
      if (selectedId === id) setSelectedId(undefined)
    } catch { setError('No se pudo eliminar el proyecto.') }
  }
  return <div className="app">
    <aside className="sidebar">
      <div className="brand"><Layers size={30}/><div><strong>ProjectHub</strong><small>Gestión de proyectos</small></div></div>
      <nav>{modules.map(({name, icon: Icon}) => <button key={name} className={`nav-item ${module === name ? 'active' : ''}`} onClick={() => setModule(name)} aria-current={module === name ? 'page' : undefined}><Icon size={18}/>{name}</button>)}</nav>
      <div className="sidebar-footer">ProjectHub · Versión 0.4</div>
    </aside>
    <div className="workspace">
      <header className="topbar"><span>Espacio de trabajo / {module}</span><select aria-label="Proyecto activo" value={projectId ?? ''} onChange={e => setSelectedId(Number(e.target.value))}>{!projects.length && <option value="">Sin proyectos</option>}{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></header>
      <main className="content"><h1>{module}</h1>
        {error && <p className="error-text" role="alert">{error}</p>}
        {module === 'Mis proyectos' ? <>
          <p className="muted">Crea y administra tus proyectos desde un único lugar.</p>
          <section className="panel"><h2>Crear proyecto</h2><form className="create-form" onSubmit={e => {e.preventDefault(); void createProject()}}><input placeholder="Nombre del nuevo proyecto" aria-label="Nombre del proyecto" value={name} onChange={e => setName(e.target.value)} required/><button type="submit" className="primary" disabled={!name.trim()}><Plus size={18}/>Crear proyecto</button></form></section>
          <section className="panel"><h2>Proyectos guardados ({projects.length})</h2>{!projects.length && <p className="empty">Todavía no tienes proyectos. Crea el primero.</p>}{projects.map(p => <div className="project-row" key={p.id}><FolderOpen size={24}/><div className="project-info"><strong>{p.name}</strong><small>Creado: {new Date(p.createdAt).toLocaleDateString('es-CL')}</small></div><button className="secondary" onClick={() => {setSelectedId(p.id); setModule('Panel de control')}}>Abrir</button><button className="delete" aria-label={`Eliminar ${p.name}`} onClick={() => {if (p.id !== undefined) void deleteProject(p.id)}}><Trash2 size={18}/></button></div>)}</section>
        </> : module === 'Generador PDF' ? <DocumentTools key={projectId ?? 'empty'} project={currentProject} onImported={id => {setSelectedId(id); setModule('Panel de control')}}/>
        : !currentProject || projectId === undefined ? <section className="panel"><p className="muted">Crea un proyecto para comenzar.</p><button className="primary" onClick={() => setModule('Mis proyectos')}>Ir a Mis proyectos</button></section>
        : module === 'Panel de control' ? <Dashboard project={currentProject} records={records} navigate={setModule}/>
        : module === 'Planificación' ? <Planning key={projectId} projectId={projectId} records={records}/>
        : module === 'Configuración' ? <ProjectSettings key={projectId} project={currentProject}/>
        : groups[module] ? <Records key={`${projectId}-${module}`} module={module} projectId={projectId} records={records}/>
        : <section className="panel"><h2>{currentProject.name}</h2><p className="muted">Módulo pendiente de implementación.</p></section>}
      </main>
    </div>
  </div>
}
export default App
