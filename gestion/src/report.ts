import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { type Project, type ProjectRecord } from './projectStore'
import { schemas, recordLabel } from './recordSchemas'
import { costAmount, money } from './costMath'

export const reportSections = [
  {id:'plan',title:'Planificación y gestión',sections:['hitos','tareas']},
  {id:'problem',title:'Problemática y requerimientos',sections:['problema','actores','caracteristicas','rf','rnf','dependencias','limitaciones']},
  {id:'cloud',title:'Alternativas cloud',sections:['proveedores','costos','seleccion']},
  {id:'security',title:'Controles de seguridad',sections:['controles']},
  {id:'implementation',title:'Implementación',sections:['componentes','reglas','diagramas','disponibilidad','bitacora','evidencias']},
  {id:'validation',title:'Validación',sections:['pruebas','hallazgos']},
  {id:'evaluation',title:'Evaluación final',sections:['cia','riesgos','gobierno','mejoras']},
] as const
export interface ReportOptions {
  title:string; font:'helvetica'|'times'|'courier'; fontSize:number; paper:'a4'|'letter'|'legal'; cover:boolean; pageNumbers:boolean; index:boolean; fullImages:boolean; titles:Record<string,string>; hidden:string[]
}
export function getReportOptions(project:Pick<Project,'name'|'meta'>):ReportOptions {
 const m=project.meta??{}
 let titles:Record<string,string>={};let hidden:string[]=[]
 try {const x:unknown=JSON.parse(m.reportTitles||'{}');if(x&&typeof x==='object'&&!Array.isArray(x))titles=Object.fromEntries(Object.entries(x).filter(([,v])=>typeof v==='string'))}catch{/* defaults */}
 try {const x:unknown=JSON.parse(m.reportHidden||'[]');if(Array.isArray(x))hidden=x.filter(v=>typeof v==='string')}catch{/* defaults */}
 return {title:m.reportTitle??project.name,font:m.reportFont==='times'||m.reportFont==='courier'?m.reportFont:'helvetica',fontSize:Math.max(10,Math.min(14,Number(m.reportSize)||11)),paper:m.reportPaper==='letter'||m.reportPaper==='legal'?m.reportPaper:'a4',cover:m.reportCover!=='false',pageNumbers:m.reportNumbers!=='false',index:m.reportIndex!=='false',fullImages:m.reportImages==='true',titles,hidden}
}
export function optionsMeta(o:ReportOptions):Record<string,string> {return {reportTitle:o.title,reportFont:o.font,reportSize:String(o.fontSize),reportPaper:o.paper,reportCover:String(o.cover),reportNumbers:String(o.pageNumbers),reportIndex:String(o.index),reportImages:String(o.fullImages),reportTitles:JSON.stringify(o.titles),reportHidden:JSON.stringify(o.hidden)}}
function imageElement(src:string):Promise<HTMLImageElement>{return new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(new Error('No se pudo leer una imagen del proyecto.'));i.src=src})}
const plain=(s:string)=>s.replace(/[→]/g,'->').replace(/[✓✔]/g,'OK').replace(/[✗❌]/g,'X').replace(/[–—]/g,'-').replace(/\t/g,'    ')
export async function generateReport(project:Pick<Project,'name'|'createdAt'|'meta'>,records:ProjectRecord[],options:ReportOptions):Promise<jsPDF> {
 const doc=new jsPDF({orientation:'portrait',unit:'mm',format:options.paper,compress:true})
 const W=doc.internal.pageSize.getWidth(), H=doc.internal.pageSize.getHeight(), M=17, usable=W-2*M, bottom=H-19
 let y=M
 const contents:{title:string;page:number}[]=[]
 const meta=project.meta??{}
 const bySection=(id:string)=>records.filter(r=>r.section===id)
 const page=()=>{doc.addPage();y=M}
 const room=(h:number)=>{if(y+h>bottom)page()}
 function text(value:string,size=options.fontSize,bold=false,color= [35,48,66]){
   doc.setFont(options.font,bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(color[0],color[1],color[2]);
   const step=size*.352778*1.36
   const lines=doc.splitTextToSize(plain(value),usable) as string[]
   for(const line of lines){room(step);doc.text(line,M,y+step*.8);y+=step}
   y+=2
 }
 const heading=(s:string)=>{room(15);text(s,16,true,[27,68,132]);y+=3}
 const sub=(s:string)=>{room(12);text(s,12,true);y+=1}
 const field=(label:string,value:string)=>{if(!value)return;room(12);text(label,10,true,[65,81,101]);text(value);y+=1}
 const ref=(v:string)=>records.find(r=>String(r.id)===v)
 function reference(v:string){const r=ref(v);return r?recordLabel(r):'Referencia no disponible'}
 function table(headers:string[],body:string[][]){
   room(20)
   autoTable(doc,{startY:y,head:[headers.map(plain)],body:body.map(row=>row.map(plain)),margin:{left:M,right:M,top:M,bottom:19},theme:'grid',styles:{font:options.font,fontSize:Math.max(8,options.fontSize-2),cellPadding:2,overflow:'linebreak',textColor:[35,48,66],valign:'top'},headStyles:{fillColor:[27,68,132],textColor:255},rowPageBreak:'avoid'})
   y=((doc as jsPDF & {lastAutoTable?:{finalY:number}}).lastAutoTable?.finalY??y)+6
 }
 async function picture(src:string,title:string){
   const img=await imageElement(src)
   const iw=img.naturalWidth,ih=img.naturalHeight
   if(!iw||!ih)throw new Error(`Imagen inválida: ${title}`)
   const maxH=bottom-M-17
   // Wide images fit page width. Tall screenshots are split at original resolution, with a small overlap.
   const displayW=Math.min(usable,Math.max(35,iw*25.4/96))
   const scale=displayW/iw
   const maxPixels=Math.max(1,Math.floor(maxH/scale))
   const slices=Math.ceil(ih/maxPixels)
   if(options.fullImages||slices>1){if(y>M+1)page()}
   const overlap=Math.min(32,Math.floor(maxPixels*.04))
   let top=0,part=1
   while(top<ih){
     const height=Math.min(maxPixels,ih-top),displayH=height*scale
     if(y+displayH+13>bottom)page()
     text(`${title}${slices>1?` · parte ${part}`:''}`,10,true)
     const canvas=document.createElement('canvas');canvas.width=iw;canvas.height=height
     const ctx=canvas.getContext('2d');if(!ctx)throw new Error('No se pudo procesar la imagen.')
     ctx.fillStyle='#ffffff';ctx.fillRect(0,0,iw,height);ctx.drawImage(img,0,top,iw,height,0,0,iw,height)
     doc.addImage(canvas.toDataURL('image/png'),'PNG',M+(usable-displayW)/2,y,displayW,displayH,undefined,'FAST')
     y+=displayH+5
     if(top+height>=ih)break
     top+=height-overlap;part++;page()
   }
 }
 if(options.cover){
   y=35
   text(meta.institucion||'',14,true,[65,81,101]);y+=12
   text(options.title||project.name,27,true,[19,34,56]);y+=6
   if(meta.subtitulo)text(meta.subtitulo,15);y+=12
   for(const [k,label] of [['autor','Autor / estudiante'],['asignatura','Asignatura o área'],['docente','Docente o supervisor'],['lista','Número de lista'],['inicio','Fecha de inicio'],['entrega','Fecha de entrega'],['urlSistema','URL del sistema'],['urlRepositorio','URL del repositorio']])field(label,meta[k]||'')
   field('Fecha de generación',new Date().toLocaleDateString('es-CL'))
   page()
 } else {text(options.title||project.name,22,true);field('Autor',meta.autor||'');field('Fecha de generación',new Date().toLocaleDateString('es-CL'))}
 let indexPage:number|undefined
 if(options.index){if(y>M+1)page();indexPage=doc.getNumberOfPages();page()}
 for(const [i,section] of reportSections.filter(s=>!options.hidden.includes(s.id)).entries()){
   const title=`${i+1}. ${options.titles[section.id]?.trim()||section.title}`
   room(22);contents.push({title,page:doc.getNumberOfPages()});heading(title)
   if(section.id==='problem'&&meta.descripcion)field('Descripción general',meta.descripcion)
   if(section.id==='plan'){
     const tasks=bySection('tareas'),done=tasks.filter(r=>r.data.estado==='Completada').length
     text(`Avance: ${tasks.length?Math.round(done/tasks.length*100)+'%':'Sin tareas'} (${done} de ${tasks.length} tareas completadas).`)
     const roles=[...new Set(tasks.map(r=>r.data.rol||'Sin rol'))];if(roles.length)table(['Rol','Total','Completadas'],roles.map(role=>[role,String(tasks.filter(r=>(r.data.rol||'Sin rol')===role).length),String(tasks.filter(r=>(r.data.rol||'Sin rol')===role&&r.data.estado==='Completada').length)]))
   }
   if(section.id==='cloud'&&bySection('proveedores').length){sub('Comparación de proveedores');table(['Proveedor','Servicios','Seguridad / disponibilidad','Costo mensual (USD)'],bySection('proveedores').map(r=>[r.data.nombre||'',r.data.servicios||'', [r.data.seguridad,r.data.disponibilidad].filter(Boolean).join('\n'),r.data.costo||'No registrado']))}
   for(const id of section.sections){
     const rows=bySection(id),schema=schemas.find(s=>s.id===id)
     sub(schema?.title??(id==='hitos'?'Hitos':'Tareas'))
     if(!rows.length){text('Sin registros.',10,false,[90,105,120]);continue}
     if(id==='costos'){
       table(['Proveedor','Recurso','Cantidad','Precio unitario USD','Subtotal USD'],rows.map(r=>[r.data.proveedor?reference(r.data.proveedor):'Sin proveedor',r.data.nombre||'',r.data.cantidad||'',r.data.precio||'',costAmount(r.data)===null?'No válido':money(costAmount(r.data)!)]))
       const totals=new Map<string,number>();for(const r of rows){const n=costAmount(r.data);if(n!==null){const k=r.data.proveedor||'';totals.set(k,(totals.get(k)??0)+n)}}
       for(const [k,n] of totals)field('Total mensual estimado — '+(k?reference(k):'Sin proveedor'),money(n));
     }
     if(id==='hitos'||id==='tareas'){
       table(['Actividad','Responsable / rol','Inicio / término','Dependencia / hito','Estado'],rows.map(r=>[r.data.nombre||'', [r.data.responsable,r.data.rol].filter(Boolean).join('\n'),[r.data.inicio,r.data.termino].filter(Boolean).join('\n'),[r.data.dependencia?reference(r.data.dependencia):'',r.data.hito?reference(r.data.hito):''].filter(Boolean).join('\n'),r.data.estado||'']))
       for(const r of rows)if(r.data.descripcion)field(r.data.nombre||'Descripción',r.data.descripcion)
       continue
     }
     for(const r of rows){
       room(16);text(recordLabel(r),12,true)
       for(const f of schema?.fields??[]){if(['nombre','codigo'].includes(f.key)||f.type==='image')continue;const val=r.data[f.key];if(val)field(f.label,f.type==='reference'?reference(val):val)}
       if(id==='riesgos'&&r.data.probabilidad&&r.data.impacto)field('Nivel calculado',`${Number(r.data.probabilidad)*Number(r.data.impacto)}/25`)
       if(r.data.imagen)await picture(r.data.imagen,recordLabel(r))
       y+=4
     }
   }
   y+=5
 }
 if(!contents.length)text('No se seleccionaron secciones para este documento.')
 if(indexPage!==undefined){doc.setPage(indexPage);y=M;heading('Índice');for(const entry of contents){doc.setFont(options.font,'normal');doc.setFontSize(10);const lines=doc.splitTextToSize(plain(entry.title.length>110?entry.title.slice(0,107)+'...':entry.title),usable-15) as string[];for(const [i,line] of lines.entries()){doc.text(line,M,y+4);if(i===0)doc.text(String(entry.page),W-M,y+4,{align:'right'});y+=6}y+=2}}
 const total=doc.getNumberOfPages()
 for(let n=1;n<=total;n++){doc.setPage(n);doc.setDrawColor(214,223,233);doc.line(M,H-14,W-M,H-14);doc.setFont(options.font,'normal');doc.setFontSize(9);doc.setTextColor(76,92,111);if(options.pageNumbers)doc.text(`${n} / ${total}`,W-M,H-9,{align:'right'})}
 return doc
}
