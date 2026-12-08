import { db, type Project, type ProjectRecord } from './projectStore'
import { schemas } from './recordSchemas'

interface ProjectFile {
  format: 'ProjectHub'
  version: 1
  project: Omit<Project,'id'>
  records: ProjectRecord[]
}
const allowed = new Set(['hitos','tareas',...schemas.map(s=>s.id)])
function isObject(value: unknown): value is Record<string,unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
function stringMap(value: unknown): Record<string,string> {
  if (!isObject(value) || Object.values(value).some(v=>typeof v!=='string')) throw new Error('Los campos del proyecto deben ser textos.')
  return Object.fromEntries(Object.entries(value).filter(([k])=>!['__proto__','constructor','prototype'].includes(k))) as Record<string,string>
}
export function validateProjectFile(input: unknown): ProjectFile {
  if (!isObject(input)||input.format!=='ProjectHub'||input.version!==1||!isObject(input.project)||!Array.isArray(input.records)) throw new Error('Archivo incompatible. Selecciona un JSON exportado por ProjectHub (versión 1).')
  const p=input.project
  if(typeof p.name!=='string'||!p.name.trim()||typeof p.createdAt!=='string'||Number.isNaN(Date.parse(p.createdAt))) throw new Error('Los datos generales del proyecto no son válidos.')
  const project: Omit<Project,'id'>={name:p.name,createdAt:p.createdAt,meta:p.meta===undefined?{}:stringMap(p.meta)}
  const ids=new Set<number>()
  const records: ProjectRecord[]=input.records.map((value:unknown)=>{
    if(!isObject(value)||typeof value.id!=='number'||!Number.isSafeInteger(value.id)||value.id<1||ids.has(value.id)||typeof value.section!=='string'||!allowed.has(value.section)) throw new Error('Existe un registro inválido o duplicado.')
    ids.add(value.id)
    const data=stringMap(value.data)
    if(data.imagen&&!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(data.imagen)) throw new Error('Una imagen adjunta tiene un formato inválido.')
    return {id:value.id,projectId:0,section:value.section,data}
  })
  return {format:'ProjectHub',version:1,project,records}
}
export async function snapshotProject(id:number):Promise<ProjectFile> {
  return await db.transaction('r',db.projects,db.records,async()=>{
    const project=await db.projects.get(id)
    if(!project)throw new Error('El proyecto ya no existe.')
    return {format:'ProjectHub',version:1,project:{name:project.name,createdAt:project.createdAt,meta:project.meta??{}},records:await db.records.where('projectId').equals(id).toArray()}
  })
}
export function downloadJSON(file:ProjectFile) {
  const list=file.project.meta?.lista?.trim().replace(/[^a-zA-Z0-9_-]/g,'')
  const filename=list?`proyecto-${list}.json`:`${file.project.name.replace(/[^a-zA-Z0-9_-]+/g,'-')||'proyecto'}.json`
  const url=URL.createObjectURL(new Blob([JSON.stringify(file,null,2)],{type:'application/json'}))
  const a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000)
}
export async function importProjectFile(file:File):Promise<number> {
  const parsed=validateProjectFile(JSON.parse(await file.text()))
  return await db.transaction('rw',db.projects,db.records,async()=>{
    const projectId=await db.projects.add(parsed.project)
    const map=new Map<string,string>()
    const inserted: {id:number;record:ProjectRecord}[]=[]
    for(const record of parsed.records){
      const id=await db.records.add({projectId,section:record.section,data:{...record.data}})
      map.set(String(record.id),String(id));inserted.push({id,record})
    }
    for(const {id,record} of inserted){
      const data={...record.data}
      const refs=schemas.find(s=>s.id===record.section)?.fields.filter(f=>f.type==='reference').map(f=>f.key)??(['hitos','tareas'].includes(record.section)?['hito','dependencia']:[])
      for(const key of refs)if(data[key])data[key]=map.get(data[key])??''
      await db.records.update(id,{data})
    }
    return projectId
  })
}
