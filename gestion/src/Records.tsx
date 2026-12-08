import { useState } from 'react'
import { Pencil, Plus, Trash2, Image as ImageIcon } from 'lucide-react'
import { db, type ProjectRecord } from './projectStore'
import { groups, schemas, recordLabel, type Schema } from './recordSchemas'
import { NistPicker } from './NistPicker'
import { RiskMatrix } from './ProjectVisuals'
import { CloudCosts, TopologyEditor } from './CloudTools'
import { costAmount } from './costMath'

const empty = (schema: Schema) => Object.fromEntries(schema.fields.map(f => [f.key, '']))
export function Records({ module, projectId, records }: { module: string; projectId: number; records: ProjectRecord[] }) {
 const options = groups[module]
 const [section, setSection] = useState(options[0].id)
 const schema = options.find(s => s.id === section) ?? options[0]
 const [draft,setDraft] = useState<Record<string,string>>(() => empty(options[0]))
 const [editing,setEditing] = useState<number|null>(null)
 const [error,setError] = useState('')
 const [busy,setBusy] = useState(false)
 const [reading,setReading] = useState(false)
 const [search,setSearch] = useState('')
 const rows = records.filter(r => r.section === schema.id)
 const visible = rows.filter(r => Object.entries(r.data).filter(([k])=>k!=='imagen').some(([,v])=>v.toLowerCase().includes(search.toLowerCase())))
 const change = (key:string,value:string) => setDraft(old=>({...old,[key]:value}))
 function reset(next = schema) {setSection(next.id);setDraft(empty(next));setEditing(null);setError('');setSearch('')}
 async function loadImage(key:string,file?:File) {
  if(!file) return
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)){setError('Selecciona una imagen PNG, JPG o WebP.');return}
  setReading(true);setError('')
  try { const data = await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(file)});change(key,data) }
  catch {setError('No fue posible leer la imagen.')} finally {setReading(false)}
 }
 async function save(){
  setError(''); if(schema.fields.some(f=>f.required&&!draft[f.key]?.trim())){setError('Completa los campos obligatorios.');return}
  if(schema.id==='costos'&&costAmount(draft)===null){setError('Ingresa una cantidad y precio válidos, mayores o iguales a cero.');return}
  setBusy(true)
  try {if(editing===null)await db.records.add({projectId,section:schema.id,data:{...draft}});else await db.records.update(editing,{data:{...draft}});reset()}
  catch{setError('No se pudo guardar. Revisa el espacio disponible del navegador.')}finally{setBusy(false)}
 }
 async function remove(row:ProjectRecord){
  const id=row.id;if(id===undefined||!window.confirm(`¿Eliminar ${recordLabel(row)}? Se quitarán sus referencias.`))return
  try {await db.transaction('rw',db.records,async()=>{for(const r of records){if(r.id===undefined||r.id===id)continue;const fields=schemas.find(s=>s.id===r.section)?.fields.filter(f=>f.type==='reference')??[];const data={...r.data};let changed=false;for(const f of fields){if(data[f.key]===String(id)){data[f.key]='';changed=true}}if(changed)await db.records.update(r.id,{data})}await db.records.delete(id)});if(editing===id)reset()}
  catch{setError('No se pudo eliminar el registro.')}
 }
 function display(key:string,value:string){const field=schema.fields.find(f=>f.key===key);if(field?.type==='reference'){const row=records.find(r=>String(r.id)===value);return row?recordLabel(row):'Referencia no disponible'}return value}
 return <><p className="muted">Agrega, modifica o elimina registros según las necesidades del proyecto.</p><div className="tabstrip">{options.map(s=><button key={s.id} disabled={busy||reading} className={schema.id===s.id?'primary':'secondary'} onClick={()=>reset(s)}>{s.title} ({records.filter(r=>r.section===s.id).length})</button>)}</div>
 {schema.id==='controles'&&<NistPicker existing={rows.map(r=>r.data.codigo??'')} disabled={busy||reading} onSelect={(control,version)=>{setDraft(old=>({...old,codigo:control.code,nombre:control.spanish??control.title,normativa:`NIST SP 800-53 Rev. 5 (${version})`}));setError('');document.getElementById('record-editor')?.scrollIntoView({behavior:'smooth',block:'start'})}}/>}
 {schema.id==='riesgos'&&<RiskMatrix records={records}/>}
 {schema.id==='costos'&&<CloudCosts records={records} draft={draft}/>}
 {schema.id==='diagramas'&&<TopologyEditor key={projectId} projectId={projectId} records={records}/>}
 <section id="record-editor" className="panel"><h2>{editing===null?'Nuevo registro':'Editar registro'} · {schema.title}</h2>{schema.description&&<p className="muted">{schema.description}</p>}
 <form onSubmit={e=>{e.preventDefault();void save()}}><div className="field-grid">{schema.fields.map(f=><label key={f.key} className={['textarea','image'].includes(f.type??'')?'full-field':undefined}>{f.label}{f.required?' *':''}
 {f.type==='textarea'?<textarea rows={3} value={draft[f.key]??''} onChange={e=>change(f.key,e.target.value)}/>:f.type==='select'?<select value={draft[f.key]??''} onChange={e=>change(f.key,e.target.value)}><option value="">Seleccionar</option>{f.options?.map(v=><option key={v}>{v}</option>)}</select>:f.type==='reference'?<select value={draft[f.key]??''} onChange={e=>change(f.key,e.target.value)}><option value="">Sin asociación</option>{records.filter(r=>f.sections?.includes(r.section)).map(r=><option key={r.id} value={r.id}>{recordLabel(r)}</option>)}</select>:f.type==='image'?<><input type="file" accept="image/png,image/jpeg,image/webp" disabled={reading||busy} onChange={e=>{void loadImage(f.key,e.target.files?.[0]);e.target.value=''}}/>{draft[f.key]&&<><img className="evidence-preview" src={draft[f.key]} alt="Vista previa de evidencia"/><button type="button" className="secondary" onClick={()=>change(f.key,'')}>Quitar imagen</button></>}</>:<input type={f.type??'text'} step={f.type==='number'?'any':undefined} min={f.type==='number'?0:undefined} required={f.required} value={draft[f.key]??''} onChange={e=>change(f.key,e.target.value)}/>}
 </label>)}</div>{error&&<p className="error-text" role="alert">{error}</p>}<div className="form-actions"><button type="submit" className="primary" disabled={busy||reading}><Plus size={17}/>{reading?'Cargando imagen…':busy?'Guardando…':editing===null?'Agregar registro':'Guardar cambios'}</button>{editing!==null&&<button type="button" className="secondary" disabled={busy||reading} onClick={()=>reset()}>Cancelar</button>}</div></form></section>
 <section className="panel"><div className="record-heading"><h2>{schema.title} ({rows.length})</h2><input aria-label="Buscar registros" placeholder="Buscar registros" value={search} onChange={e=>setSearch(e.target.value)}/></div>{!visible.length?<p className="empty">{rows.length?'No se encontraron coincidencias.':'Aún no hay registros.'}</p>:visible.map(r=><article className="detail-record" key={r.id}><div className="record-heading"><h3>{recordLabel(r)}</h3><div className="form-actions"><button className="secondary icon-action" disabled={busy||reading} aria-label={`Editar ${recordLabel(r)}`} onClick={()=>{setEditing(r.id??null);setDraft({...empty(schema),...r.data});setError('');window.scrollTo({top:0,behavior:'smooth'})}}><Pencil size={16}/></button><button className="delete icon-action" disabled={busy||reading} aria-label={`Eliminar ${recordLabel(r)}`} onClick={()=>void remove(r)}><Trash2 size={16}/></button></div></div><dl className="record-details">{schema.fields.filter(f=>!['nombre','codigo','imagen'].includes(f.key)&&r.data[f.key]).map(f=><div key={f.key}><dt>{f.label}</dt><dd>{display(f.key,r.data[f.key])}</dd></div>)}</dl>{r.data.imagen&&<div className="evidence-item"><ImageIcon size={16}/><span>Imagen adjunta</span><img className="evidence-preview" src={r.data.imagen} alt={recordLabel(r)}/></div>}{schema.id==='riesgos'&&r.data.probabilidad&&r.data.impacto&&<p className="muted">Nivel calculado: {Number(r.data.probabilidad)*Number(r.data.impacto)}/25</p>}</article>)}</section></>
}
