import { useEffect, useState } from 'react'
import { Download, FileText, FileJson, Upload } from 'lucide-react'
import { db, type Project } from './projectStore'
import { snapshotProject, downloadJSON, importProjectFile } from './projectTransfer'
import { generateReport, getReportOptions, optionsMeta, reportSections, type ReportOptions } from './report'

export function DocumentTools({project,onImported}:{project?:Project;onImported:(id:number)=>void}) {
 const [options,setOptions]=useState(()=>getReportOptions(project??{name:''}))
 const [busy,setBusy]=useState(false)
 const [message,setMessage]=useState('')
 const [error,setError]=useState('')
 const [preview,setPreview]=useState('')
 useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview)},[preview])
 const change=<K extends keyof ReportOptions>(key:K,value:ReportOptions[K])=>setOptions(old=>({...old,[key]:value}))
 async function run(work:()=>Promise<void>){setBusy(true);setMessage('');setError('');try{await work()}catch(e){setError(e instanceof Error?e.message:'No se pudo completar la operación.')}finally{setBusy(false)}}
 async function saveOptions(){if(project?.id===undefined)throw new Error('Selecciona un proyecto.');const p=await db.projects.get(project.id);if(!p)throw new Error('El proyecto ya no existe.');await db.projects.update(project.id,{meta:{...p.meta,...optionsMeta(options)}})}
 async function pdf(asPreview:boolean){await saveOptions();const data=await snapshotProject(project!.id!);const doc=await generateReport(data.project,data.records,options);if(asPreview){setPreview(URL.createObjectURL(doc.output('blob')));setMessage('Vista previa generada desde los datos guardados.')}else{doc.save(`${(options.title||data.project.name).replace(/[\\/:*?"<>|]/g,'-')}.pdf`);setMessage('PDF generado.')}}
 async function exportFile(){await saveOptions();downloadJSON(await snapshotProject(project!.id!));setMessage('JSON exportado con los registros y las imágenes.')} 
 async function importFile(file?:File){if(!file)return;await run(async()=>{const id=await importProjectFile(file);onImported(id)})}
 return <>
 <p className="muted">Genera documentos desde tus registros. El PDF y el JSON se construyen a partir de la información guardada en el navegador.</p>
 <section className="panel"><h2>Archivo del proyecto</h2><p className="muted">Exporta una copia completa para respaldarla o trasladarla a otro equipo. Al importar se crea un proyecto independiente, sin sobrescribir el original.</p><div className="form-actions"><button className="secondary" disabled={busy||!project} onClick={()=>void run(exportFile)}><FileJson size={18}/> Exportar JSON</button><label className="secondary import-label"><Upload size={18}/> Importar JSON<input type="file" accept=".json,application/json" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';void importFile(f)}}/></label></div><p className="muted report-note">Antes de publicar un archivo, revisa que no contenga contraseñas, llaves privadas ni datos confidenciales.</p></section>
 {project&&<><section className="panel"><h2>Configurar documento</h2><div className="field-grid">
 <label className="full-field">Título del informe<input value={options.title} disabled={busy} onChange={e=>change('title',e.target.value)}/></label>
 <label>Modalidad del informe<select value={options.mode??'compact'} disabled={busy} onChange={e=>change('mode',e.target.value as ReportOptions['mode'])}><option value="executive">Ejecutivo (sin anexo de capturas)</option><option value="compact">Técnico compacto</option><option value="detailed">Técnico detallado</option></select></label>
 <label>Fuente<select value={options.font} disabled={busy} onChange={e=>change('font',e.target.value as ReportOptions['font'])}><option value="helvetica">Helvetica</option><option value="times">Times</option><option value="courier">Courier</option></select></label>
 <label>Tamaño de letra<select value={options.fontSize} disabled={busy} onChange={e=>change('fontSize',Number(e.target.value))}>{[10,11,12,13,14].map(n=><option key={n}>{n}</option>)}</select></label>
 <label>Formato de papel<select value={options.paper} disabled={busy} onChange={e=>change('paper',e.target.value as ReportOptions['paper'])}><option value="a4">A4</option><option value="letter">Carta</option><option value="legal">Legal</option></select></label>
 </div><div className="report-checks">{([{k:'cover',label:'Incluir portada'},{k:'index',label:'Incluir índice'},{k:'pageNumbers',label:'Numerar páginas'},{k:'fullImages',label:'Una página independiente por imagen'}] as const).map(item=><label key={item.k}><input type="checkbox" checked={options[item.k]} disabled={busy} onChange={e=>change(item.k,e.target.checked)}/>{item.label}</label>)}</div><h3>Secciones del informe</h3><p className="muted">Puedes cambiar los títulos u ocultar secciones para otros proyectos. En la evaluación actual conserva todas las secciones exigidas.</p><div className="report-sections">{reportSections.map(s=><div key={s.id}><label className="report-section-toggle"><input type="checkbox" checked={!options.hidden.includes(s.id)} disabled={busy} onChange={e=>change('hidden',e.target.checked?options.hidden.filter(x=>x!==s.id):[...options.hidden,s.id])}/><span>{s.title}</span></label><input aria-label={`Título de ${s.title}`} value={options.titles[s.id]??s.title} disabled={busy} onChange={e=>change('titles',{...options.titles,[s.id]:e.target.value})}/></div>)}</div><div className="form-actions"><button className="secondary" disabled={busy} onClick={()=>void run(async()=>{await saveOptions();setMessage('Configuración guardada.')})}>Guardar configuración</button><button className="secondary" disabled={busy} onClick={()=>void run(()=>pdf(true))}><FileText size={18}/> Vista previa</button><button className="primary" disabled={busy} onClick={()=>void run(()=>pdf(false))}><Download size={18}/> Generar PDF</button></div></section>
 {preview&&<section className="panel"><div className="record-heading"><h2>Vista previa del PDF</h2><button className="secondary" onClick={()=>setPreview('')}>Cerrar</button></div><p className="muted">Esta es una copia del momento de generación. Vuelve a generar la vista previa después de editar datos.</p><iframe className="pdf-preview" src={preview} title="Vista previa del documento técnico"/></section>}</>}
 {busy&&<p role="status" className="muted">Procesando el documento o archivo…</p>}{message&&<p role="status">{message}</p>}{error&&<p role="alert" className="error-text">{error}</p>}
 </>
}
