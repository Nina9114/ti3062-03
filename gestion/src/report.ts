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
export type ReportMode = 'executive'|'compact'|'detailed'
export interface ReportOptions {
  mode?:ReportMode;
  title:string; font:'helvetica'|'times'|'courier'; fontSize:number; paper:'a4'|'letter'|'legal'; cover:boolean; pageNumbers:boolean; index:boolean; fullImages:boolean; titles:Record<string,string>; hidden:string[]
}
export function getReportOptions(project:Pick<Project,'name'|'meta'>):ReportOptions {
 const m=project.meta??{}
 let titles:Record<string,string>={};let hidden:string[]=[]
 try {const x:unknown=JSON.parse(m.reportTitles||'{}');if(x&&typeof x==='object'&&!Array.isArray(x))titles=Object.fromEntries(Object.entries(x).filter(([,v])=>typeof v==='string'))}catch{/* defaults */}
 try {const x:unknown=JSON.parse(m.reportHidden||'[]');if(Array.isArray(x))hidden=x.filter(v=>typeof v==='string')}catch{/* defaults */}
 return {mode:m.reportMode==='executive'||m.reportMode==='detailed'?m.reportMode:'compact',title:m.reportTitle??project.name,font:m.reportFont==='times'||m.reportFont==='courier'?m.reportFont:'helvetica',fontSize:Math.max(10,Math.min(14,Number(m.reportSize)||11)),paper:m.reportPaper==='letter'||m.reportPaper==='legal'?m.reportPaper:'a4',cover:m.reportCover!=='false',pageNumbers:m.reportNumbers!=='false',index:m.reportIndex!=='false',fullImages:m.reportImages==='true',titles,hidden}
}
export function optionsMeta(o:ReportOptions):Record<string,string> {return {reportMode:o.mode??'compact',reportTitle:o.title,reportFont:o.font,reportSize:String(o.fontSize),reportPaper:o.paper,reportCover:String(o.cover),reportNumbers:String(o.pageNumbers),reportIndex:String(o.index),reportImages:String(o.fullImages),reportTitles:JSON.stringify(o.titles),reportHidden:JSON.stringify(o.hidden)}}
function imageElement(src:string):Promise<HTMLImageElement>{return new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(new Error('No se pudo leer una imagen del proyecto.'));i.src=src})}
const plain=(s:string)=>s.replace(/[→]/g,'->').replace(/[✓✔]/g,'OK').replace(/[✗❌]/g,'X').replace(/[–—]/g,'-').replace(/\t/g,'    ')

// Identidad institucional: imágenes proporcionadas para esta plantilla.
const inacapCover = {src:'data:image/png;base64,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',width:272,height:272}
const inacapHeader = {src:'data:image/png;base64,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8YszVzcK8iioNbEeELSB6dOnL1u2LEaATTJJkowDLaNiV1IUQtcAJk6cuHDhwkwYDsDg4GDgf0T029/+9je/+U3GB6OqCxYsuPHGGy+55JKgR8exCJNl9jlW/moJVMe++ACL1tZWM/diJ3U+n7/rrrtM0Y4RUCkaGIaXied8/vOfv/nmmxsbG8PA7PempqaDBw/yGSvUMlZDbHaFAiCXy40dO7ZSSDzjSo69t0ERLm0z9iCbAyKjjfX19cXtd3d3nzx5Ml57+7BkyZLRo0fHzCkTUc/YcaWgL51yXDIKddg8sVvLlDnT1muMq2QMiDCv73znO4HUgTd3dnbedNNNZ7SKXWMJWkgt+pZhaOfOnV1dXZWEWkzuZ599dtgQqS1ezCeYefLkya2trcPmbJRq90H02FD7+vp27tx56tSpEJ8pGx+1d995552w/KZshcj8aWsXYW845wIbjrW63t7ejwOMalQ7bBk2b9786quv3n///RYKqNf7UONW9t5ff/31V1xxRV0h+oxHsbe3d926da+//vrvfve7en0lGRH5QegW9LBcLjdv3rzHH388w3Sdc2cLjIhoYGDgrrvuMisaldMwYgUrpleNixFemTBhQsahV+M4rfT3999www3mdAg2R+AuZRuMlzx4KD749gukaGpqWrFixbZt20p1OD5LYOS9v//++1euXBmLtmGp7JwLUKhXCoRnlZSjKmJ6yZIl27dvD6pP0KuqZECEScX5LR+u627ChAllB5CcJaxo27ZtK1asiKlcKVcrpn7sgK4dSWbrNTU14XSTg5cvX/7444/HXQf7sWxSXi0+gg8i1MLzjTfeKDuABAounEREzSd9tPgkQBRqh25dCMW+n6YfSE+s5CD2HisB/P/JC999992BgYHY2W10mTJlygUXXFBWctnXzs7ON998s0YDJ17IV1555fjx42ba1C4ZrcLf//73GBnBnfiZz3xm4sSJlYx2Vd23b585zD74xot7Ccr+nXfeWToLVU2gxEoEEKQ2BBUBogAE5IUhICqk6YMKh7NJIxyRgoVYVchTAb7FtLUPG02Z5SSid955Z+fOnTGLDolEd99999y5c6u0tmHDhltvvbV2UzkoE5s3b25ra/vqV79amhKfcQG8r2EUhWwIhcavXHXVVQ888IDFTCqV+fPn//nPf85Msy75FfPj4H8yfTGfz+/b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',width:194,height:53}
export async function generateReport(project:Pick<Project,'name'|'createdAt'|'meta'>,records:ProjectRecord[],options:ReportOptions):Promise<jsPDF> {
 const doc=new jsPDF({orientation:'portrait',unit:'mm',format:options.paper,compress:true})
 const W=doc.internal.pageSize.getWidth(), H=doc.internal.pageSize.getHeight(), M=17, usable=W-2*M, bottom=H-17
 const contents:{title:string;page:number}[]=[]
 const meta=project.meta??{}
 const mode=options.mode??'compact'
 const detailed=mode==='detailed', executive=mode==='executive'
 const branded=/inacap/i.test(meta.institucion||'')
 const TOP=branded?24:M
 const accent=branded?[225,25,25]:[27,68,132]
 let y=TOP
 const bySection=(id:string)=>records.filter(r=>r.section===id)
 const page=()=>{doc.addPage();y=TOP}
 const room=(h:number)=>{if(y+h>bottom)page()}
 function measure(value:string,size=options.fontSize,bold=false,width=usable){
   doc.setFont(options.font,bold?'bold':'normal');doc.setFontSize(size)
   return (doc.splitTextToSize(plain(value),width) as string[]).length*size*.352778*1.16+2
 }
 function text(value:string,size=options.fontSize,bold=false,color=[35,48,66]){
   doc.setFont(options.font,bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(color[0],color[1],color[2]);
   const step=size*.352778*1.16
   const lines=doc.splitTextToSize(plain(value),usable) as string[]
   for(const line of lines){room(step);doc.text(line,M,y+step*.8);y+=step}
   y+=1.5
 }
 const heading=(s:string)=>{room(measure(s,15,true)+25);text(s,15,true,accent);y+=2}
 const field=(label:string,value:string)=>{if(value){room(10);text(label+': '+value,options.fontSize)}}
 const ref=(v:string)=>records.find(r=>String(r.id)===v)
 function reference(v:string){const r=ref(v);return r?recordLabel(r):'Referencia no disponible'}
 const tableSize=Math.max(9,Math.min(11,options.fontSize-1))
 // Dates are civil dates, not UTC timestamps in the printed document.
 const dateLabel=(v:string)=>{const m=/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/.exec(v);return m?`${m[3]}-${m[2]}-${m[1]}`:v}
 function table(title:string,headers:string[],body:string[][],widths:number[],keep=false,note='',cellColor?:(row:number,col:number)=>[number,number,number]|undefined){
   if(!body.length)return
   const headTitle=note?title+'\n'+note:title
   const head=[[{content:plain(headTitle),colSpan:headers.length,styles:{fillColor:[248,248,248] as [number,number,number],textColor:accent as [number,number,number],fontStyle:'bold' as const,fontSize:tableSize+1}}],headers.map(plain)]
   const columnStyles=Object.fromEntries(widths.map((w,i)=>[i,{cellWidth:usable*w}]))
   // Keep the caption and column headings with the first row, and repeat them on continuation pages.
   const firstHeight=Math.max(...body[0].map((v,i)=>measure(v,tableSize,false,Math.max(5,usable*widths[i]-3))))
   const headHeight=measure(headTitle,tableSize+1,true,usable-3)+Math.max(...headers.map((v,i)=>measure(v,tableSize,true,Math.max(5,usable*widths[i]-3))))+7
   room(Math.min(bottom-TOP,headHeight+firstHeight+3))
   autoTable(doc,{startY:y,head,body:body.map(row=>row.map(plain)),margin:{left:M,right:M,top:TOP,bottom:17},theme:'grid',styles:{font:options.font,fontSize:tableSize,cellPadding:1.35,overflow:'linebreak',textColor:[35,48,66],valign:'top',lineWidth:.12,lineColor:[225,228,232]},headStyles:{fillColor:accent as [number,number,number],textColor:255},alternateRowStyles:{fillColor:[249,250,251]},columnStyles,showHead:'everyPage',rowPageBreak:'avoid',pageBreak:keep?'avoid':'auto',didParseCell:data=>{if(data.section==='body'&&cellColor){const color=cellColor(data.row.index,data.column.index);if(color)data.cell.styles.fillColor=color}}})
   y=((doc as jsPDF & {lastAutoTable?:{finalY:number}}).lastAutoTable?.finalY??y)+3.5
 }
 type ReportField={key:string;label:string;type?:string}
 const shortRef=(v:string)=>{const r=ref(v);if(!r)return v?'Referencia no disponible':'';return r.data.codigo||((r.data.nombre||'').match(/^[A-Z]+\d+(?:\.\d+)?(?=\s|[·.]|$)/)?.[0])||recordLabel(r)}
 const join=(...parts:(string|undefined)[])=>parts.filter(Boolean).join('\n')
 const fieldsFor=(id:string)=>schemas.find(s=>s.id===id)?.fields??[]
 const getLabel=(id:string)=>schemas.find(s=>s.id===id)?.title??(id==='hitos'?'Hitos':'Tareas')
 function values(r:ProjectRecord,fields:readonly ReportField[],keys?:string[],exclude:string[]=[]){
   const active=fields.filter(f=>!['nombre','codigo','imagen',...exclude].includes(f.key)&&f.type!=='image'&&(!keys||keys.includes(f.key))&&r.data[f.key])
   return active.map(f=>{
     const v=r.data[f.key];return f.label+': '+(f.type==='reference'?reference(v):['fecha','inicio','termino'].includes(f.key)?dateLabel(v):v)
   }).join('\n')
 }
 function fitImage(img:HTMLImageElement,maxHeight:number){
   const iw=img.naturalWidth,ih=img.naturalHeight
   if(!iw||!ih)throw new Error('Imagen inválida')
   const scale=Math.min(usable/iw,maxHeight/ih,Math.max(35,iw*25.4/96)/iw)
   return {w:iw*scale,h:ih*scale}
 }
 async function picture(src:string,title:string){
   let img:HTMLImageElement
   try{img=await imageElement(src)}catch{room(15);text(title+' — imagen no disponible',10,true);return}
   const captionHeight=measure(title,10,true)+2
   const maxH=bottom-TOP-captionHeight-5
   const fit=fitImage(img,maxH)
   if(options.fullImages&&y>TOP+1)page()
   if(y+captionHeight+fit.h+3>bottom){
     const remaining=bottom-y-captionHeight-4
     // Reduce only slightly to fill the remaining page; do not make terminal text illegible.
     if(!options.fullImages&&remaining>=fit.h*.86&&remaining>=22){
       const scaled=fitImage(img,remaining);fit.w=scaled.w;fit.h=scaled.h
     }else page()
   }
   text(title,10,true,[65,81,101])
   const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight
   const ctx=canvas.getContext('2d');if(!ctx)throw new Error('No se pudo procesar la imagen.')
   ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0)
   doc.addImage(canvas.toDataURL('image/png'),'PNG',M+(usable-fit.w)/2,y,fit.w,fit.h,undefined,'FAST')
   y+=fit.h+3
 }
 function academicCover(){
   const CM=24, cw=W-2*CM
   const logoSize=Math.min(43,cw*.28)
   doc.addImage(inacapCover.src,'PNG',CM,0,logoSize,logoSize,'inacap-cover','FAST')
   const title=options.title||project.name
   const match=title.match(/^(Evaluación\s+\d+)\s*[-–—]\s*(.+)$/i)
   const main=match?match[1].toUpperCase():title
   const subtitle=match?match[2]:(meta.subtitulo||'')
   const top=H*.43
   doc.setDrawColor(225,25,25);doc.setLineWidth(.35);doc.line(CM,top,W-CM,top)
   doc.setFont('helvetica','bold');doc.setTextColor(225,25,25);doc.setFontSize(19)
   const mainLines=doc.splitTextToSize(plain(main),cw-8) as string[]
   let cursor=top+15
   for(const line of mainLines){doc.text(line,W/2,cursor,{align:'center'});cursor+=8}
   if(subtitle&&subtitle!==main){
     doc.setFontSize(15);doc.setFont('helvetica','normal')
     for(const line of doc.splitTextToSize(plain(subtitle),cw-10) as string[]){doc.text(line,W/2,cursor,{align:'center'});cursor+=6.5}
   }
   const lower=cursor+7;doc.line(CM,lower,W-CM,lower)
   const academic=[['NOMBRES',meta.autor],['CARRERA',meta.carrera||'Ingeniería en Informática'],['ASIGNATURA',meta.asignatura],['PROFESOR',meta.docente],['SECCIÓN',meta.seccion],['FECHA',meta.fechaPortada||meta.entrega],['NÚMERO DE LISTA',meta.lista],['FECHA DE GENERACIÓN',new Date().toLocaleDateString('es-CL')],['SISTEMA',meta.urlSistema],['REPOSITORIO',meta.urlRepositorio]]
   doc.setFont('helvetica','normal');doc.setFontSize(10);doc.setTextColor(25,25,25)
   let infoY=Math.max(lower+11,H*.69)
   for(const [label,value] of academic){if(!value)continue;for(const line of doc.splitTextToSize(plain(label+': '+value),cw) as string[]){doc.text(line,CM,infoY);infoY+=4.5}}
 }
 if(options.cover&&branded){academicCover();page()}
 else if(options.cover){
   y=35
   text(meta.institucion||'',14,true,[65,81,101]);y+=12
   text(options.title||project.name,27,true,[19,34,56]);y+=6
   if(meta.subtitulo)text(meta.subtitulo,15);y+=12
   for(const [k,label] of [['autor','Autor / estudiante'],['asignatura','Asignatura o área'],['docente','Docente o supervisor'],['lista','Número de lista'],['inicio','Fecha de inicio'],['entrega','Fecha de entrega'],['urlSistema','URL del sistema'],['urlRepositorio','URL del repositorio']])field(label,meta[k]||'')
   field('Fecha de generación',new Date().toLocaleDateString('es-CL'))
   page()
 } else {text(options.title||project.name,22,true);field('Autor',meta.autor||'');field('Fecha de generación',new Date().toLocaleDateString('es-CL'))}
 let indexPage:number|undefined
 if(options.index){if(y>TOP+1)page();indexPage=doc.getNumberOfPages();page()}
 const selected=reportSections.filter(s=>!options.hidden.includes(s.id))
 if(selected.some(s=>s.id==='problem')&&(meta.descripcion||bySection('problema').length)){
   room(42);contents.push({title:'Introducción y objetivos',page:doc.getNumberOfPages()});heading('Introducción y objetivos')
   if(meta.descripcion)text(meta.descripcion)
   for(const r of bySection('problema'))if(r.data.objetivo)field('Objetivo general',r.data.objetivo)
   const specific=bySection('rf').map(r=>[shortRef(String(r.id)),r.data.descripcion||r.data.nombre])
   if(specific.length)table('Objetivos funcionales derivados de los requerimientos',['ID','Objetivo'],specific,[.18,.82])
   y+=4
 }
 for(const [i,section] of selected.entries()){
   const title=`${i+1}. ${options.titles[section.id]?.trim()||section.title}`
   room(42);contents.push({title,page:doc.getNumberOfPages()});heading(title)
   // The introduction already includes the project description.
   if(section.id==='plan'&&branded){
     field('Número de lista',meta.lista||'')
     field('Sistema de gestión',meta.urlSistema||'')
     field('Repositorio',meta.urlRepositorio||'')
   }
   if(section.id==='plan'){
     const tasks=bySection('tareas'),done=tasks.filter(r=>r.data.estado==='Completada').length
     text(`Avance: ${tasks.length?Math.round(done/tasks.length*100)+'%':'Sin tareas'} (${done} de ${tasks.length} tareas completadas).`)
     const roles=[...new Set(tasks.map(r=>r.data.rol||'Sin rol'))]
     if(roles.length)table('Distribución de tareas',['Rol','Total','Completadas'],roles.map(role=>[role,String(tasks.filter(r=>(r.data.rol||'Sin rol')===role).length),String(tasks.filter(r=>(r.data.rol||'Sin rol')===role&&r.data.estado==='Completada').length)]),[.58,.21,.21],true)
   }
   for(const id of section.sections){
     const rows=bySection(id),fields=fieldsFor(id),label=getLabel(id)
     if(!rows.length)continue
     if(id==='evidencias'){
       if(executive){text(`${rows.length} evidencias registradas; ${rows.filter(r=>r.data.imagen).length} con captura. Consulte el informe técnico o los registros del sistema.`,10);continue}
       if(detailed)table(label+' - registro y resultados',['Evidencia','Contexto y descripción','Comando y resultado'],rows.map(r=>[recordLabel(r),values(r,fields,['fecha','componente','descripcion','tarea','control']),[values(r,fields,['comando','resultado']),r.data.imagen?'Captura: anexo de evidencias':'Sin captura incorporada'].filter(Boolean).join('\n')]),[.23,.39,.38])
       else table('Catálogo de evidencias',['Código / título','Descripción y resultado','Tarea / control'],rows.map(r=>[recordLabel(r),join(r.data.descripcion,r.data.resultado),join(dateLabel(r.data.fecha||''),r.data.componente,[shortRef(r.data.tarea||''),shortRef(r.data.control||'')].filter(Boolean).join(' / '),r.data.imagen?'Ver anexo':'Sin captura')]),[.25,.54,.21],false,'Los comandos se documentan en la bitácora y en las pruebas; el detalle individual permanece en ProjectHub.')
       continue
     }
     if(id==='bitacora'&&!detailed){
       if(executive){text(`${rows.length} actividades de implementación registradas. Consulte la bitácora técnica para los comandos y evidencias.`,10);continue}
       const owners=[...new Set(rows.map(r=>r.data.responsable||'Sin responsable'))]
       table('Bitácora técnica',['Fecha / actividad','Configuración, resultado y justificación','Referencias'],rows.map(r=>[join(dateLabel(r.data.fecha||''),recordLabel(r),r.data.servidor,owners.length>1?r.data.responsable:''),join(r.data.comando?'Comando: '+r.data.comando:'',r.data.resultado?'Resultado: '+r.data.resultado:'',r.data.justificacion?'Justificación: '+r.data.justificacion:''),join(shortRef(r.data.tarea||''),shortRef(r.data.control||''),shortRef(r.data.evidencia||''))]),[.24,.61,.15],false,owners.length===1?'Responsable: '+owners[0]:'')
       continue
     }
     if(id==='costos'){
       table(label,['Recurso / proveedor','Cantidad / precio','Subtotal USD / detalle'],rows.map(r=>[recordLabel(r)+'\n'+(r.data.proveedor?reference(r.data.proveedor):'Sin proveedor'),values(r,fields,['unidad','cantidad','precio']),[costAmount(r.data)===null?'No válido':money(costAmount(r.data)!),values(r,fields,undefined,['proveedor','unidad','cantidad','precio'])].filter(Boolean).join('\n')]),[.31,.25,.44])
       const totals=new Map<string,number>();for(const r of rows){const n=costAmount(r.data);if(n!==null){const k=r.data.proveedor||'';totals.set(k,(totals.get(k)??0)+n)}}
       for(const [k,n] of totals)field('Total mensual estimado - '+(k?reference(k):'Sin proveedor'),money(n))
       continue
     }
     if(id==='hitos'||id==='tareas'){
       const owners=[...new Set(rows.map(r=>r.data.responsable||'Sin responsable'))]
       const role=(v:string)=>({'Administración':'ADM','Desarrollo':'DEV','Auditoría':'AUD'} as Record<string,string>)[v]||v
       if(detailed){
       table(label,['Actividad / descripción','Responsable / rol','Inicio / término','Dependencia / hito','Estado'],rows.map(r=>[[r.data.nombre,r.data.descripcion].filter(Boolean).join('\n'),[r.data.responsable,r.data.rol].filter(Boolean).join('\n'),[r.data.inicio,r.data.termino].filter(Boolean).map(dateLabel).join('\n'),[r.data.dependencia?reference(r.data.dependencia):'',r.data.hito?reference(r.data.hito):''].filter(Boolean).join('\n'),r.data.estado||'']),[.35,.18,.15,.17,.15])
       }else table(label,['Actividad / descripción','Rol','Inicio / fin','Dep. / hito','Estado'],rows.map(r=>[join(r.data.nombre,r.data.descripcion),join(role(r.data.rol||''),owners.length>1?r.data.responsable:''),join(dateLabel(r.data.inicio||''),dateLabel(r.data.termino||'')),join(shortRef(r.data.dependencia||''),shortRef(r.data.hito||'')),r.data.estado||'']),[.46,.10,.15,.13,.16],false,(owners.length===1?'Responsable: '+owners[0]+'. ':'')+'ADM: Administración; DEV: Desarrollo; AUD: Auditoría.')
       if(id==='tareas'){
         const valid=rows.map(r=>({r,a:Date.parse((r.data.inicio||'').slice(0,10)+'T00:00:00Z'),b:Date.parse((r.data.termino||'').slice(0,10)+'T00:00:00Z')})).filter(x=>Number.isFinite(x.a)&&Number.isFinite(x.b)&&x.b>=x.a)
         if(valid.length){
           const DAY=86400000,start=Math.min(...valid.map(x=>x.a)),end=Math.max(...valid.map(x=>x.b)),span=Math.floor((end-start)/DAY)+1,step=Math.max(1,Math.ceil(span/10)),slots=Math.ceil(span/step)
           const days=Array.from({length:slots},(_,j)=>start+j*step*DAY)
           const shortDate=(d:number)=>new Date(d).toISOString().slice(0,10).split('-').slice(1).reverse().join('/')
           const grid=valid.map(({r,a,b})=>[shortRef(String(r.id)),...days.map(d=>a<=d+(step-1)*DAY&&b>=d?'X':'')])
           table('Cronograma de actividades (Gantt)',['Tarea',...days.map(shortDate)],grid,[.16,...days.map(()=>.84/slots)],true,`Cada columna: ${step} día(s). Verde: completada; amarillo: en progreso; gris: pendiente. X: actividad planificada.`,(row,col)=>col>0&&grid[row][col]==='X'?(valid[row].r.data.estado==='Completada'?[179,226,192]:valid[row].r.data.estado==='En progreso'?[255,226,141]:[220,225,233]):undefined)
         }
       }
       continue
     }
     // Use compact tables instead of individual headings and paragraphs for each record.
     const groups:Record<string,string[]>={
       bitacora:['fecha','responsable','servidor','tarea','control','evidencia'],
       controles:['normativa','capa','requerimiento','estado','evidencia'],
       pruebas:['fecha','requerimiento','control','estado','evidencia'],
       componentes:['tipo','region','direccion'],
       reglas:['origen','destino','protocolo','accion'],
       riesgos:['probabilidad','impacto','estado','control'],
       proveedores:['servicios','seguridad','disponibilidad','costo','fuente'],
       rnf:['categoria','descripcion'],rf:['descripcion'],
       hallazgos:['clasificacion','prueba','requerimiento','control'],
       cia:['dimension','control','prueba','estado'],
       mejoras:['responsable','estado','control','hallazgo'],
       gobierno:['control','evidencia']
     }
     const keys=groups[id]
     if(keys){
       table(label,['Registro','Datos y referencias','Detalle / evaluación'],rows.map(r=>[recordLabel(r),values(r,fields,keys),[values(r,fields,undefined,keys),id==='riesgos'&&r.data.probabilidad&&r.data.impacto?`Nivel calculado: ${Number(r.data.probabilidad)*Number(r.data.impacto)}/25`:''].filter(Boolean).join('\n')]),[.24,.30,.46])
     }else{
       table(label,['Registro','Descripción / detalle'],rows.map(r=>[recordLabel(r),values(r,fields)]),[.30,.70])
     }
     if(id==='pruebas'){
       const states=['Aprobada','Fallida','Pendiente']
       const counts=states.map(state=>rows.filter(r=>r.data.estado===state).length)
       table('Resultados de validación',['Estado','Cantidad','Proporción'],states.map((state,j)=>[state,String(counts[j]),`${Math.round(counts[j]/rows.length*100)}%`]),[.4,.2,.4],true,'Estados obtenidos de los registros actuales.',(row,col)=>col===0?([[179,226,192],[255,195,195],[255,226,141]] as [number,number,number][])[row]:undefined)
     }
     if(id==='riesgos'){
       const riskIds=rows.map((r,j)=>({r,id:r.data.codigo||'R'+String(j+1).padStart(2,'0')})).filter(x=>x.r.data.estado!=='Cerrado'&&[1,2,3,4,5].includes(Number(x.r.data.probabilidad))&&[1,2,3,4,5].includes(Number(x.r.data.impacto)))
       const matrix=[5,4,3,2,1].map(p=>[String(p),...[1,2,3,4,5].map(i=>riskIds.filter(x=>Number(x.r.data.probabilidad)===p&&Number(x.r.data.impacto)===i).map(x=>x.id).join(', '))])
       table('Matriz de riesgos 5 x 5',['Prob. / impacto','1','2','3','4','5'],matrix,[.20,.16,.16,.16,.16,.16],true,'P x I: 1-5 bajo, 6-11 medio, 12-19 alto, 20-25 crítico (metodología interna de ProjectHub; excluye riesgos cerrados y valores inválidos).',(row,col)=>{if(col===0)return;const n=(5-row)*col;return n<=5?[200,235,209]:n<=11?[255,240,173]:n<=19?[255,211,161]:[249,177,177]})
       text(riskIds.map(x=>x.id+': '+recordLabel(x.r)).join(' | '),9)
     }
     // Topologies and other non-evidence visuals remain in their original section.
     for(const r of rows)if(r.data.imagen)await picture(r.data.imagen,recordLabel(r))
   }
   y+=2
 }
 if(selected.some(s=>s.id==='evaluation')){
   room(42);contents.push({title:'Conclusión técnica',page:doc.getNumberOfPages()});heading('Conclusión técnica')
   const tests=bySection('pruebas'),tasks=bySection('tareas')
   if(tests.length)text(`Validación: ${tests.filter(r=>r.data.estado==='Aprobada').length} de ${tests.length} pruebas aprobadas; ${tests.filter(r=>r.data.estado==='Pendiente').length} pendientes; ${tests.filter(r=>r.data.estado==='Fallida').length} fallidas.`)
   if(tasks.length)text(`Planificación: ${tasks.filter(r=>r.data.estado==='Completada').length} de ${tasks.length} tareas completadas.`)
   for(const r of bySection('cia'))field(r.data.dimension||recordLabel(r),r.data.analisis||'')
   const open=bySection('riesgos').filter(r=>r.data.estado!=='Cerrado');if(open.length)text(`Riesgos residuales no cerrados: ${open.length}. Consulte las medidas y estados de tratamiento en la evaluación final.`)
 }
 const sources=[...new Set([...(selected.some(s=>s.id==='cloud')?[...bySection('proveedores').map(r=>r.data.fuente),...bySection('costos').map(r=>r.data.fuente)]:[]),...(selected.some(s=>s.id==='security')?bySection('controles').map(r=>r.data.normativa):[])].filter(Boolean))]
 if(sources.length&&(selected.some(s=>s.id==='cloud'||s.id==='security'))){room(42);contents.push({title:'Referencias técnicas',page:doc.getNumberOfPages()});heading('Referencias técnicas');for(const source of sources)text(source,10)}
 // Separate the image catalogue from the body; keep all available captures and their identifiers.
 const captures=!executive&&selected.some(s=>s.id==='implementation')?bySection('evidencias').filter(r=>r.data.imagen):[]
 if(captures.length){
   if(y>TOP+1)page()
   const title='Anexo. Capturas de evidencia'
   contents.push({title,page:doc.getNumberOfPages()});heading(title)
   text('Las capturas se identifican por su código EV y corresponden al registro de evidencias del cuerpo del informe.',10)
   for(const r of captures)await picture(r.data.imagen,recordLabel(r))
 }
 if(!contents.length)text('No se seleccionaron secciones para este documento.')
 if(indexPage!==undefined){doc.setPage(indexPage);y=TOP;heading('Índice');for(const entry of contents){doc.setFont(options.font,'normal');doc.setFontSize(10);const lines=doc.splitTextToSize(plain(entry.title.length>110?entry.title.slice(0,107)+'...':entry.title),usable-15) as string[];for(const [i,line] of lines.entries()){doc.text(line,M,y+4);if(i===0)doc.text(String(entry.page),W-M,y+4,{align:'right'});y+=6}y+=2}}
 const total=doc.getNumberOfPages()
 for(let n=1;n<=total;n++){
   doc.setPage(n)
   if(branded&&options.cover&&n===1)continue
   if(branded){
     const logoW=34,logoH=logoW*inacapHeader.height/inacapHeader.width
     doc.addImage(inacapHeader.src,'PNG',M,8,logoW,logoH,'inacap-header','FAST')
   }
   if(options.pageNumbers){doc.setDrawColor(branded?225:214,branded?25:223,branded?25:233);doc.setLineWidth(.2);doc.line(M,H-14,W-M,H-14);doc.setFont(options.font,'normal');doc.setFontSize(9);doc.setTextColor(76,92,111);doc.text(`${n} / ${total}`,W-M,H-9,{align:'right'})}
 }
 doc.setPage(1)
 return doc
}
