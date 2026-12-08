import { useEffect, useMemo, useState } from 'react'
import { Search, ShieldCheck, Upload, ChevronDown, ChevronUp } from 'lucide-react'
import { families, findControls, initialCatalog, officialCatalog, officialReference, parseCatalog, type Catalog, type Control } from './nistCatalog'
import './nistPicker.css'
export function NistPicker({onSelect,existing,disabled=false}:{onSelect:(control:Control,version:string)=>void;existing:string[];disabled?:boolean}){
 const [catalog,setCatalog]=useState<Catalog>(initialCatalog)
 const [query,setQuery]=useState('')
 const [family,setFamily]=useState('')
 const [withdrawn,setWithdrawn]=useState(false)
 const [page,setPage]=useState(0)
 const [open,setOpen]=useState(true)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [source,setSource]=useState('Selección inicial incluida')
 useEffect(()=>{let active=true;fetch(`${import.meta.env.BASE_URL}nist-catalog.json`).then(r=>{if(!r.ok)throw new Error();return r.json()}).then(data=>{if(active){setCatalog(parseCatalog(data));setSource('Catálogo OSCAL local')}}).catch(()=>{});return()=>{active=false}},[])
 const results=useMemo(()=>findControls(catalog.controls,query,family,withdrawn),[catalog,query,family,withdrawn]);const pageSize=12;const totalPages=Math.max(1,Math.ceil(results.length/pageSize));const current=Math.min(page,totalPages-1)
 async function load(file?:File){if(!file)return;setBusy(true);setError('');try{setCatalog(parseCatalog(JSON.parse(await file.text())));setSource('Catálogo OSCAL importado (sesión actual)');setPage(0)}catch(e){setError(e instanceof Error?e.message:'No se pudo cargar el catálogo.')}finally{setBusy(false)}}
 return <section className="panel nist-picker"><div className="nist-title"><div><h2><ShieldCheck size={21}/> Catálogo de controles NIST</h2><p className="muted">{catalog.controls.length} entradas · {catalog.version} · {source}</p></div><button type="button" className="secondary" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?<ChevronUp size={17}/>:<ChevronDown size={17}/>} {open?'Ocultar':'Mostrar'}</button></div>{open&&<>
 <div className="nist-search"><label>Buscar por código o tecnología<div className="nist-input"><Search size={18}/><input value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}} placeholder="Ej.: AC-6, SSH, MFA, LUKS, respaldo"/></div></label><label>Familia<select value={family} onChange={e=>{setFamily(e.target.value);setPage(0)}}><option value="">Todas las familias</option>{Object.entries(families).map(([id,title])=><option key={id} value={id}>{id} · {title}</option>)}</select></label></div>
 <div className="nist-tags">{['SSH','MFA','VPC','LUKS','auditd','respaldo','incidente'].map(word=><button key={word} type="button" className="secondary" onClick={()=>{setQuery(word);setFamily('');setPage(0)}}>{word}</button>)}<label><input type="checkbox" checked={withdrawn} onChange={e=>{setWithdrawn(e.target.checked);setPage(0)}}/> Mostrar retirados</label></div>
 <p className="muted">Las coincidencias por tecnología son sugerencias orientativas; verifica la aplicabilidad y documenta la implementación real.</p>
 <div className="nist-result-list">{results.slice(current*pageSize,(current+1)*pageSize).map(c=><div className="nist-result" key={c.code}><span className="nist-code">{c.code}</span><div><strong>{c.spanish??c.title}</strong>{c.spanish&&<small>{c.title}</small>}<small>{families[c.family]??c.family}{c.withdrawn?' · Retirado':''}{existing.some(v=>v.toUpperCase()===c.code)?' · Ya registrado':''}</small></div><button type="button" className="secondary" disabled={disabled||c.withdrawn} onClick={()=>onSelect(c,catalog.version)}>Usar control</button></div>)}{!results.length&&<p className="empty">No se encontraron controles. Prueba otro código o palabra.</p>}</div>
 <div className="nist-pagination"><span>{results.length} coincidencias · Página {current+1}/{totalPages}</span><button type="button" className="secondary" disabled={current===0} onClick={()=>setPage(current-1)}>Anterior</button><button type="button" className="secondary" disabled={current+1>=totalPages} onClick={()=>setPage(current+1)}>Siguiente</button></div>
 <div className="nist-source"><a href={officialReference} target="_blank" rel="noreferrer">Normativa oficial NIST</a><a href={officialCatalog} target="_blank" rel="noreferrer">JSON oficial</a><label className="secondary nist-upload"><Upload size={16}/> {busy?'Leyendo…':'Importar catálogo OSCAL'}<input type="file" accept=".json,application/json" disabled={busy} onChange={e=>{void load(e.target.files?.[0]);e.target.value=''}}/></label></div>{error&&<p className="error-text" role="alert">{error}</p>}</>}</section>
}
