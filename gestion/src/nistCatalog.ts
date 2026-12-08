export const officialCatalog = 'https://raw.githubusercontent.com/usnistgov/oscal-content/main/nist.gov/SP800-53/rev5/json/NIST_SP-800-53_rev5_catalog.json'
export const officialReference = 'https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final'
export interface Control { code: string; title: string; family: string; spanish?: string; withdrawn?: boolean }
export interface Catalog { version: string; controls: Control[] }
const titles: [string,string,string][] = [
 ['AC-2','Account Management','Gestión de cuentas'],['AC-3','Access Enforcement','Aplicación del control de acceso'],['AC-4','Information Flow Enforcement','Control del flujo de información'],['AC-6','Least Privilege','Mínimo privilegio'],['AC-17','Remote Access','Acceso remoto'],['AC-17(2)','Protection of Confidentiality and Integrity Using Encryption','Protección de confidencialidad e integridad mediante cifrado'],['IA-2','Identification and Authentication (Organizational Users)','Identificación y autenticación de usuarios'],['IA-2(1)','Multi-factor Authentication to Privileged Accounts','Autenticación multifactor para cuentas privilegiadas'],['IA-5','Authenticator Management','Gestión de autenticadores'],['AU-2','Event Logging','Registro de eventos'],['AU-3','Content of Audit Records','Contenido de registros de auditoría'],['AU-6','Audit Record Review, Analysis, and Reporting','Revisión y análisis de registros de auditoría'],['AU-9','Protection of Audit Information','Protección de información de auditoría'],['AU-12','Audit Record Generation','Generación de registros de auditoría'],['SC-7','Boundary Protection','Protección de límites de red'],['SC-8','Transmission Confidentiality and Integrity','Confidencialidad e integridad en tránsito'],['SC-13','Cryptographic Protection','Protección criptográfica'],['SC-28','Protection of Information at Rest','Protección de información en reposo'],['SC-28(1)','Cryptographic Protection','Protección criptográfica en reposo'],['CP-9','System Backup','Respaldo del sistema'],['CP-10','System Recovery and Reconstitution','Recuperación del sistema'],['CM-2','Baseline Configuration','Configuración de referencia'],['CM-6','Configuration Settings','Parámetros de configuración'],['CM-7','Least Functionality','Funcionalidad mínima'],['SI-2','Flaw Remediation','Corrección de fallas'],['SI-4','System Monitoring','Monitoreo del sistema'],['SI-10','Information Input Validation','Validación de datos de entrada'],['RA-3','Risk Assessment','Evaluación de riesgos'],['RA-5','Vulnerability Monitoring and Scanning','Monitoreo y análisis de vulnerabilidades'],['IR-4','Incident Handling','Gestión de incidentes'],['IR-6','Incident Reporting','Reporte de incidentes'],['IR-8','Incident Response Plan','Plan de respuesta a incidentes'],['CA-7','Continuous Monitoring','Monitoreo continuo'],['SA-11','Developer Testing and Evaluation','Pruebas y evaluación del desarrollador'],['PL-2','System Security and Privacy Plans','Planes de seguridad y privacidad']
]
const translations = new Map(titles.map(([code,,spanish])=>[code,spanish]))
export const initialCatalog: Catalog = {version:'Rev. 5 · selección inicial',controls:titles.map(([code,title,spanish])=>({code,title,spanish,family:code.split('-')[0]}))}
export const families: Record<string,string> = {AC:'Control de acceso',AT:'Concientización y capacitación',AU:'Auditoría y responsabilidad',CA:'Evaluación, autorización y monitoreo',CM:'Gestión de configuración',CP:'Planificación de contingencia',IA:'Identificación y autenticación',IR:'Respuesta a incidentes',MA:'Mantenimiento',MP:'Protección de medios',PE:'Protección física y ambiental',PL:'Planificación',PM:'Gestión del programa',PS:'Seguridad del personal',PT:'Tratamiento de información personal',RA:'Evaluación de riesgos',SA:'Adquisición de sistemas y servicios',SC:'Protección de sistemas y comunicaciones',SI:'Integridad de sistemas e información',SR:'Riesgo de cadena de suministro'}
interface OscalControl { id?: string; title?: string; props?: {name?:string;value?:string}[]; controls?: OscalControl[] }
interface OscalGroup {id?: string; controls?: OscalControl[]; groups?: OscalGroup[]}
export function parseCatalog(value:unknown):Catalog {
 const doc=value as {catalog?:{metadata?:{version?:string;title?:string};groups?:OscalGroup[]}}
 if(!doc?.catalog?.groups || !Array.isArray(doc.catalog.groups)) throw new Error('El archivo no contiene un catálogo OSCAL válido.')
 const controls:Control[]=[]
 function visit(c:OscalControl){
  if(typeof c.id==='string' && typeof c.title==='string'){
   const m=c.id.match(/^([a-z]{2})-(\d+)(?:\.(\d+))?$/i)
   if(m){const code=`${m[1].toUpperCase()}-${Number(m[2])}${m[3]?`(${Number(m[3])})`:''}`;controls.push({code,title:c.title,family:m[1].toUpperCase(),spanish:translations.get(code),withdrawn:c.props?.some(p=>p.name==='status'&&p.value==='withdrawn')||/\[withdrawn/i.test(c.title)})}
  }
  c.controls?.forEach(visit)
 }
 function group(g:OscalGroup){g.controls?.forEach(visit);g.groups?.forEach(group)}
 doc.catalog.groups.forEach(group)
 if(!controls.length || !controls.some(c=>c.code==='AC-6') || !controls.some(c=>c.code==='SC-7'))throw new Error('El archivo no parece corresponder a NIST SP 800-53 Rev. 5.')
 return {version:doc.catalog.metadata?.version??'Rev. 5 (versión no declarada)',controls:[...new Map(controls.map(c=>[c.code,c])).values()]}
}
const aliases: [string[],string[]][] = [
 [['ssh','ed25519','sudo','acceso remoto'],['AC-17','AC-17(2)','AC-6','IA-2','IA-5','AU-2']],
 [['mfa','totp','2fa','multifactor','doble factor'],['IA-2','IA-2(1)','IA-5']],
 [['vpc','subred','firewall','ufw','security group','aislamiento','segmentacion'],['SC-7','AC-4','AC-3']],
 [['luks','cifrado','encryption','disco'],['SC-28','SC-28(1)','SC-13','SC-8']],
 [['auditd','auditoria','logs','bitacora'],['AU-2','AU-3','AU-6','AU-9','AU-12']],
 [['backup','respaldo','snapshot','cron','restauracion'],['CP-9','CP-10']],
 [['hardening','parches','actualizacion','vulnerabilidad'],['CM-6','CM-7','SI-2','RA-5']],
 [['incidente','incident'],['IR-4','IR-6','IR-8']],
 [['sql','inyeccion','validacion'],['SI-10','AC-3']],
 [['usuarios','permisos','privilegios'],['AC-2','AC-3','AC-6','IA-2']]
]
const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
export function findControls(controls:Control[],query:string,family:string,showWithdrawn:boolean){
 const q=normalize(query), compact=q.replace(/\s/g,'').replace(/-0+(?=\d)/,'-')
 const suggested=new Set(aliases.filter(([words])=>words.some(w=>q===normalize(w)||q.includes(normalize(w)))).flatMap(([,codes])=>codes))
 return controls.filter(c=>(!family||c.family===family)&&(showWithdrawn||!c.withdrawn)).map(c=>{const code=normalize(c.code);const text=normalize([c.title,c.spanish??'',families[c.family]??''].join(' '));return {c,score:!q?1:code===compact?100:code.startsWith(compact)?70:text.includes(q)?50:suggested.has(c.code)?30:0}}).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.c.code.localeCompare(b.c.code,undefined,{numeric:true})).map(x=>x.c)
}
