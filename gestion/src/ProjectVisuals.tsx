import { useState } from 'react'
import { CalendarRange, Grid3X3 } from 'lucide-react'
import type { ProjectRecord } from './projectStore'
import './projectVisuals.css'

const DAY = 86400000
function dateDay(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN
  const ms = Date.parse(`${value}T00:00:00Z`)
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0,10) === value ? ms / DAY : NaN
}
const dateLabel = (day: number) => new Date(day*DAY).toLocaleDateString('es-CL',{day:'2-digit',month:'2-digit',timeZone:'UTC'})
const fullDate = (day: number) => new Date(day*DAY).toLocaleDateString('es-CL',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'UTC'})
const stateClass = (state?: string) => state === 'Completada' ? 'done' : state === 'En progreso' ? 'doing' : state === 'Bloqueada' ? 'blocked' : 'waiting'

export function Gantt({records}: {records: ProjectRecord[]}) {
  const [filter,setFilter] = useState('all')
  const [status,setStatus] = useState('')
  const all = records.filter(r => ['hitos','tareas'].includes(r.section))
  const selected = all.filter(r => (filter==='all'||r.section===filter)&&(!status||r.data.estado===status))
  const dated = selected.map(r=>({r,start:dateDay(r.data.inicio),end:dateDay(r.data.termino)}))
    .filter(x=>Number.isFinite(x.start)&&Number.isFinite(x.end)&&x.end>=x.start)
    .sort((a,b)=>a.start-b.start || a.end-b.end)
  const undated = selected.length-dated.length
  const first = dated.reduce((a,x)=>Math.min(a,x.start),Infinity)
  const last = dated.reduce((a,x)=>Math.max(a,x.end),-Infinity)
  const days = dated.length ? last-first+1 : 0
  const step = days <= 14 ? 1 : days <= 70 ? 7 : Math.ceil(days/12)
  const ticks = Array.from({length:Math.ceil(days/step)},(_,i)=>first+i*step)
  return <section id="project-gantt" className="panel pv-panel">
    <div className="pv-heading"><div><h2><CalendarRange size={20}/> Carta Gantt</h2><p className="muted">Cronograma calculado a partir de las fechas guardadas.</p></div><span className="pv-count">{dated.length} actividades con fechas</span></div>
    <div className="pv-filters"><label>Tipo<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Hitos y tareas</option><option value="hitos">Solo hitos</option><option value="tareas">Solo tareas</option></select></label><label>Estado<select value={status} onChange={e=>setStatus(e.target.value)}><option value="">Todos</option>{['Pendiente','En progreso','Completada','Bloqueada'].map(s=><option key={s}>{s}</option>)}</select></label></div>
    {!dated.length ? <p className="empty">{selected.length?'Agrega fechas de inicio y término válidas a los registros seleccionados.':'No hay actividades para mostrar con estos filtros.'}</p>: <>
      <p className="pv-caption">{fullDate(first)} — {fullDate(last)} · {days} {days===1?'día':'días'} calendario</p>
      <div className="pv-scroll" tabIndex={0} aria-label="Cronograma desplazable"><div className="pv-gantt" style={{minWidth:Math.max(620,230+ticks.length*46)}}>
        <div className="pv-gantt-head"><span>Actividad / estado</span><div className="pv-axis">{ticks.map(t=><span key={t} style={{left:`${(t-first)/days*100}%`}}>{dateLabel(t)}</span>)}</div></div>
        {dated.map(({r,start,end},i)=><div className="pv-gantt-row" key={r.id??i}><div className="pv-task"><strong>{r.data.nombre||'Sin título'}</strong><small>{r.section==='hitos'?'Hito':'Tarea'} · {r.data.estado||'Sin estado'}</small><small>{fullDate(start)} – {fullDate(end)}</small>{r.data.dependencia&&<small>Depende de: {all.find(x=>String(x.id)===r.data.dependencia)?.data.nombre||'Referencia no disponible'}</small>}</div><div className="pv-track">{ticks.map(t=><span className="pv-gridline" key={t} style={{left:`${(t-first)/days*100}%`}}/>)}<div className={`pv-bar ${stateClass(r.data.estado)}`} style={{left:`${(start-first)/days*100}%`,width:`${(end-start+1)/days*100}%`}} title={`${r.data.nombre}: ${fullDate(start)} – ${fullDate(end)}`} /></div></div>)}
      </div></div>
      <div className="pv-legend">{[['waiting','Pendiente'],['doing','En progreso'],['done','Completada'],['blocked','Bloqueada']].map(([c,s])=><span key={c}><i className={`pv-swatch ${c}`}/>{s}</span>)}</div>
    </>}
    {undated>0&&<p className="pv-caption">{undated} {undated===1?'actividad sin fechas válidas; no se grafica.':'actividades sin fechas válidas; no se grafican.'}</p>}
  </section>
}

const SCALE = [1,2,3,4,5]
export function riskLevel(score:number) { return score>=20?'Crítico':score>=12?'Alto':score>=6?'Medio':'Bajo' }
const levelClass = (score:number) => score>=20?'critical':score>=12?'high':score>=6?'medium':'low'
function validScale(value?:string) {return SCALE.includes(Number(value))}
export function RiskMatrix({records}:{records:ProjectRecord[]}) {
  const [cell,setCell]=useState<{p:number;i:number}|null>(null)
  const [includeClosed,setIncludeClosed]=useState(false)
  const all=records.filter(r=>r.section==='riesgos'&&(includeClosed||r.data.estado!=='Cerrado'))
  const risks=all.filter(r=>validScale(r.data.probabilidad)&&validScale(r.data.impacto))
  const matching=cell?risks.filter(r=>Number(r.data.probabilidad)===cell.p&&Number(r.data.impacto)===cell.i):risks
  const count=(p:number,i:number)=>risks.filter(r=>Number(r.data.probabilidad)===p&&Number(r.data.impacto)===i).length
  return <section className="panel pv-panel"><div className="pv-heading"><div><h2><Grid3X3 size={20}/> Matriz de riesgos</h2><p className="muted">Probabilidad × impacto · Selecciona una celda para explorar los riesgos registrados.</p></div><span className="pv-count">{risks.length} evaluados</span></div>
    <label className="pv-check"><input type="checkbox" checked={includeClosed} onChange={e=>{setIncludeClosed(e.target.checked);setCell(null)}}/> Incluir riesgos cerrados</label>
    <div className="pv-matrix-layout"><div className="pv-matrix-area"><div className="pv-axis-label">Probabilidad ↑</div><div className="pv-matrix">{[...SCALE].reverse().map(p=><div className="pv-matrix-row" key={p}><span className="pv-axis-number">{p}</span>{SCALE.map(i=><button type="button" key={i} className={`pv-cell ${levelClass(p*i)}`} aria-pressed={cell?.p===p&&cell?.i===i} aria-label={`Probabilidad ${p}, impacto ${i}, nivel ${riskLevel(p*i)}, ${count(p,i)} riesgos`} onClick={()=>setCell(old=>old?.p===p&&old?.i===i?null:{p,i})}><strong>{p*i}</strong><small>{count(p,i)} {count(p,i)===1?'riesgo':'riesgos'}</small></button>)}</div>)}<div className="pv-matrix-row"><span/>{SCALE.map(i=><span key={i} className="pv-axis-number">{i}</span>)}</div></div><div className="pv-axis-label pv-axis-bottom">Impacto →</div><div className="pv-legend">{[['low','Bajo 1–5'],['medium','Medio 6–11'],['high','Alto 12–19'],['critical','Crítico 20–25']].map(([c,s])=><span key={c}><i className={`pv-swatch ${c}`}/>{s}</span>)}</div></div>
    <div className="pv-risk-list"><div className="pv-heading"><h3>{cell?`P ${cell.p} × I ${cell.i} = ${cell.p*cell.i}`:'Riesgos evaluados'}</h3>{cell&&<button type="button" className="secondary" onClick={()=>setCell(null)}>Ver todos</button>}</div>{matching.length?matching.slice().sort((a,b)=>Number(b.data.probabilidad)*Number(b.data.impacto)-Number(a.data.probabilidad)*Number(a.data.impacto)).map((r,i)=>{const score=Number(r.data.probabilidad)*Number(r.data.impacto);return <div className="pv-risk-row" key={r.id??i}><div><strong>{r.data.nombre||'Sin título'}</strong><small>{r.data.estado||'Sin estado'}</small></div><span className={`pv-risk-tag ${levelClass(score)}`}>{riskLevel(score)} · {score}</span></div>}):<p className="muted">{cell?'No hay riesgos en esta celda.':'Registra riesgos con probabilidad e impacto para visualizar la matriz.'}</p>}</div></div>
    {all.length!==risks.length&&<p className="pv-caption">{all.length-risks.length} registros sin valores válidos de probabilidad e impacto.</p>}<p className="pv-caption">Escala propuesta de 1 a 5; los umbrales son una metodología interna del sistema, no una exigencia de la pauta.</p>
  </section>
}
