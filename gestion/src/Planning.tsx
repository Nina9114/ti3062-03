import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { db, type Project, type ProjectRecord } from './projectStore'
import { Gantt } from './ProjectVisuals'

const statusOptions = ['Pendiente', 'En progreso', 'Completada', 'Bloqueada']
const blank = (): Record<string, string> => ({ nombre: '', responsable: '', rol: '', inicio: '', termino: '', dependencia: '', hito: '', estado: 'Pendiente', descripcion: '' })

export function Planning({ projectId, records }: { projectId: number; records: ProjectRecord[] }) {
  const [section, setSection] = useState('hitos')
  const [editing, setEditing] = useState<number | null>(null)
  const [draft, setDraft] = useState(blank)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const planning = records.filter(r => ['hitos', 'tareas'].includes(r.section))
  const rows = planning.filter(r => r.section === section)
  const milestones = planning.filter(r => r.section === 'hitos')
  function reset(nextSection = section) {
    setSection(nextSection); setEditing(null); setDraft(blank()); setError('')
  }
  function change(field: string, value: string) {
    setDraft(old => ({ ...old, [field]: value }))
  }
  function dependencyCycle(start: string) {
    const seen = new Set<string>()
    let id = start
    while (id) {
      if (id === String(editing) || seen.has(id)) return true
      seen.add(id)
      id = planning.find(r => String(r.id) === id)?.data.dependencia ?? ''
    }
    return false
  }
  async function save() {
    setError('')
    if (!draft.nombre.trim() || !draft.responsable.trim() || !draft.rol.trim()) {
      setError('Completa el nombre, el responsable y el rol.'); return
    }
    if (draft.inicio && draft.termino && draft.termino < draft.inicio) {
      setError('La fecha de término no puede ser anterior al inicio.'); return
    }
    if (dependencyCycle(draft.dependencia)) {
      setError('La dependencia genera un ciclo. Elige otra.'); return
    }
    setSaving(true)
    try {
      const data = { ...draft, nombre: draft.nombre.trim() }
      if (editing === null) await db.records.add({ projectId, section, data })
      else await db.records.update(editing, { data })
      reset()
    } catch { setError('No se pudo guardar. Intenta nuevamente.') }
    finally { setSaving(false) }
  }
  async function remove(row: ProjectRecord) {
    if (row.id === undefined || !window.confirm(`¿Eliminar ${row.data.nombre}? Se quitarán las referencias a este registro.`)) return
    const id = row.id
    try {
      await db.transaction('rw', db.records, async () => {
        for (const r of planning) {
          if (r.id === undefined || r.id === id) continue
          const data = { ...r.data }
          let changed = false
          for (const field of ['dependencia', 'hito']) {
            if (data[field] === String(id)) { data[field] = ''; changed = true }
          }
          if (changed) await db.records.update(r.id, { data })
        }
        await db.records.delete(id)
      })
      if (editing === id) reset()
    } catch { setError('No se pudo eliminar el registro.') }
  }
  const labelFor = (id: string) => planning.find(r => String(r.id) === id)?.data.nombre || '—'
  return <>
    <p className="muted">Organiza el trabajo por hitos y tareas. Todos los registros son editables.</p>
    <div className="tabstrip" aria-label="Tipo de planificación">
      <button className={section === 'hitos' ? 'primary' : 'secondary'} onClick={() => reset('hitos')}>Hitos ({milestones.length})</button>
      <button className={section === 'tareas' ? 'primary' : 'secondary'} onClick={() => reset('tareas')}>Tareas ({planning.filter(r => r.section === 'tareas').length})</button>
      <button type="button" className="secondary" onClick={() => document.getElementById('project-gantt')?.scrollIntoView({behavior:'smooth',block:'start'})}>Ver carta Gantt</button>
    </div>
    <section className="panel">
      <h2>{editing === null ? 'Agregar' : 'Editar'} {section === 'hitos' ? 'hito' : 'tarea'}</h2>
      <form onSubmit={e => { e.preventDefault(); void save() }}>
        <div className="field-grid">
          <label>Nombre<input required value={draft.nombre} onChange={e => change('nombre', e.target.value)} /></label>
          <label>Responsable<input required value={draft.responsable} onChange={e => change('responsable', e.target.value)} /></label>
          <label>Rol<input required list="roles-plan" value={draft.rol} onChange={e => change('rol', e.target.value)} placeholder="Selecciona o escribe un rol" /></label>
          <datalist id="roles-plan">{Array.from(new Set(['Administración', 'Desarrollo', 'Auditoría', ...planning.map(r => r.data.rol).filter(Boolean)])).map(role => <option key={role} value={role} />)}</datalist>
          <label>Estado<select value={draft.estado} onChange={e => change('estado', e.target.value)}>{statusOptions.map(s => <option key={s}>{s}</option>)}</select></label>
          <label>Fecha de inicio<input type="date" value={draft.inicio} onChange={e => change('inicio', e.target.value)} /></label>
          <label>Fecha de término<input type="date" min={draft.inicio || undefined} value={draft.termino} onChange={e => change('termino', e.target.value)} /></label>
          <label>Dependencia<select value={draft.dependencia} onChange={e => change('dependencia', e.target.value)}><option value="">Sin dependencia</option>{planning.filter(r => r.id !== editing).map(r => <option key={r.id} value={r.id}>{r.data.nombre}</option>)}</select></label>
          {section === 'tareas' && <label>Hito asociado<select value={draft.hito} onChange={e => change('hito', e.target.value)}><option value="">Sin hito asociado</option>{milestones.map(r => <option key={r.id} value={r.id}>{r.data.nombre}</option>)}</select></label>}
          <label className="full-field">Descripción<textarea rows={3} value={draft.descripcion} onChange={e => change('descripcion', e.target.value)} /></label>
        </div>
        {error && <p className="error-text" role="alert">{error}</p>}
        <div className="form-actions"><button type="submit" className="primary" disabled={saving}><Plus size={17}/>{saving ? 'Guardando…' : editing === null ? 'Agregar registro' : 'Guardar cambios'}</button>{editing !== null && <button type="button" className="secondary" onClick={() => reset()}>Cancelar</button>}</div>
      </form>
    </section>
    <section className="panel">
      <h2>{section === 'hitos' ? 'Hitos' : 'Tareas'} registrados ({rows.length})</h2>
      {!rows.length ? <p className="empty">Aún no hay registros en esta sección.</p> : <div className="table-wrap"><table className="record-table"><thead><tr>{['Nombre', 'Responsable / rol', 'Inicio', 'Término', 'Dependencia', ...(section === 'tareas' ? ['Hito'] : []), 'Estado', 'Acciones'].map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map(row => <tr key={row.id}><td><strong>{row.data.nombre}</strong>{row.data.descripcion && <small className="table-note">{row.data.descripcion}</small>}</td><td>{row.data.responsable}<small className="table-note">{row.data.rol}</small></td><td>{row.data.inicio || '—'}</td><td>{row.data.termino || '—'}</td><td>{labelFor(row.data.dependencia)}</td>{section === 'tareas' && <td>{labelFor(row.data.hito)}</td>}<td><span className="status-label">{row.data.estado}</span></td><td><div className="form-actions"><button type="button" className="secondary icon-action" aria-label={`Editar ${row.data.nombre}`} onClick={() => { if (row.id === undefined) return; setEditing(row.id); setDraft({ ...blank(), ...row.data }); setError(''); window.scrollTo({ top: 0, behavior: 'smooth' }) }}><Pencil size={16}/></button><button type="button" className="delete icon-action" aria-label={`Eliminar ${row.data.nombre}`} onClick={() => void remove(row)}><Trash2 size={16}/></button></div></td></tr>)}</tbody></table></div>}
    </section>
    <Gantt records={records}/>
  </>
}

const metadata = [ ['autor','Autor / estudiante'], ['institucion','Institución'], ['asignatura','Asignatura o área'], ['docente','Docente o supervisor'], ['lista','Número de lista (opcional)'], ['inicio','Fecha de inicio'], ['entrega','Fecha de entrega'], ['urlSistema','URL del sistema'], ['urlRepositorio','URL del repositorio'], ['subtitulo','Subtítulo del informe'] ]
export function ProjectSettings({ project }: { project: Project }) {
  const [name, setName] = useState(project.name)
  const [meta, setMeta] = useState(project.meta ?? {})
  const [message, setMessage] = useState('')
  async function save() {
    if (project.id === undefined || !name.trim()) return
    try { await db.projects.update(project.id, { name: name.trim(), meta }); setMessage('Cambios guardados correctamente.') }
    catch { setMessage('No se pudieron guardar los cambios.') }
  }
  return <section className="panel"><h2>Datos generales del proyecto</h2><p className="muted">Esta información se utilizará posteriormente en la portada y el documento.</p><form onSubmit={e => { e.preventDefault(); void save() }}><div className="field-grid"><label className="full-field">Nombre del proyecto<input required value={name} onChange={e => {setName(e.target.value); setMessage('')}} /></label>{metadata.map(([key, label]) => <label key={key}>{label}<input type={['inicio','entrega'].includes(key) ? 'date' : 'text'} value={meta[key] ?? ''} onChange={e => {setMeta(old => ({...old,[key]: e.target.value})); setMessage('')}} /></label>)}<label className="full-field">Descripción general<textarea rows={4} value={meta.descripcion ?? ''} onChange={e => {setMeta(old => ({...old,descripcion:e.target.value})); setMessage('')}} /></label></div><div className="form-actions"><button type="submit" className="primary">Guardar configuración</button><span role="status">{message}</span></div></form></section>
}

export function Dashboard({ project, records, navigate }: { project: Project; records: ProjectRecord[]; navigate: (module: string) => void }) {
  const tasks = records.filter(r => r.section === 'tareas')
  const milestones = records.filter(r => r.section === 'hitos')
  const complete = tasks.filter(r => r.data.estado === 'Completada').length
  const progress = tasks.length ? Math.round(complete / tasks.length * 100) : 0
  return <><p className="muted">{project.name}</p><section className="panel"><h2>Avance de la planificación</h2><div className="progress-summary"><strong>{tasks.length ? `${progress}%` : 'Sin tareas'}</strong><span>{complete} de {tasks.length} completadas</span></div><progress className="planning-progress" max={100} value={progress} aria-label="Avance de tareas"/><p className="muted">El avance se calcula con las tareas completadas respecto del total registrado.</p><div className="metric-line">{statusOptions.map(s => <div key={s}><strong>{tasks.filter(t => t.data.estado === s).length}</strong><span>{s}</span></div>)}</div><button className="primary" onClick={() => navigate('Planificación')}>Abrir planificación</button></section><section className="panel"><h2>Hitos del proyecto ({milestones.length})</h2>{!milestones.length ? <p className="muted">Agrega tus hitos en Planificación.</p> : milestones.map(h => <div key={h.id} className="project-row"><div className="project-info"><strong>{h.data.nombre}</strong><small>{h.data.termino || 'Sin fecha de término'}</small></div><span className="status-label">{h.data.estado}</span></div>)}<div className="form-actions"><button className="secondary" onClick={() => navigate('Configuración')}>Editar datos del proyecto</button></div></section><p className="muted">Indicadores calculados a partir de los registros del proyecto.</p><section className="panel"><h2>Seguridad y validación</h2><div className="metric-line">{[{label:'Controles implementados',value:records.filter(r=>r.section==='controles'&&['Implementado','Verificado'].includes(r.data.estado)).length,module:'Controles NIST'},{label:'Pruebas aprobadas',value:records.filter(r=>r.section==='pruebas'&&r.data.estado==='Aprobada').length,module:'Pruebas técnicas'},{label:'Pruebas fallidas',value:records.filter(r=>r.section==='pruebas'&&r.data.estado==='Fallida').length,module:'Pruebas técnicas'},{label:'Riesgos residuales',value:records.filter(r=>r.section==='riesgos'&&r.data.estado!=='Cerrado').length,module:'Riesgos y mejoras'}].map(m=><div key={m.label}><strong>{m.value}</strong><span>{m.label}</span><button className="secondary metric-link" onClick={()=>navigate(m.module)}>Ver módulo</button></div>)}</div></section></>
}
