import { useState, useRef } from 'react'
import { Calculator, Network, Plus, Save, Trash2, Download } from 'lucide-react'
import { db, type ProjectRecord } from './projectStore'
import { costAmount, money } from './costMath'
import './cloudTools.css'

export function CloudCosts({records,draft}:{records:ProjectRecord[];draft:Record<string,string>}) {
 const costs=records.filter(r=>r.section==='costos')
 const providers=records.filter(r=>r.section==='proveedores')
 const grouped=new Map<string,number>()
 for(const r of costs){const n=costAmount(r.data);if(n!==null){const k=r.data.proveedor||'';grouped.set(k,(grouped.get(k)??0)+n)}}
 const preview=costAmount(draft)
 return <section className="panel cloud-tools"><h2><Calculator size={19}/> Estimación mensual de recursos</h2><p className="muted">Agrega los recursos en el formulario inferior. Cada proveedor se calcula por separado, sin sumar alternativas como si fueran un único servicio.</p>
 <div className="table-wrap"><table className="record-table"><thead><tr><th>Proveedor</th><th>Recurso</th><th>Cantidad × precio</th><th>Subtotal USD</th></tr></thead><tbody>{costs.map(r=><tr key={r.id}><td>{providers.find(p=>String(p.id)===r.data.proveedor)?.data.nombre||'Sin proveedor'}</td><td>{r.data.nombre}</td><td>{r.data.cantidad} × {r.data.precio} {r.data.unidad}</td><td>{costAmount(r.data)===null?'No válido':money(costAmount(r.data)!)}</td></tr>)}</tbody></table></div>
 {!costs.length&&<p className="muted">Todavía no hay recursos cotizados.</p>}
 <div className="cloud-totals">{[...grouped].map(([key,total])=><div key={key}><span>{providers.find(p=>String(p.id)===key)?.data.nombre||'Sin proveedor'}</span><strong>{money(total)} / mes</strong></div>)}</div>
 <p className="cloud-estimate">Subtotal del formulario: <strong>{preview===null?'—':money(preview)}</strong></p><small className="muted">Estimación, no factura ni saldo del Learner Lab. Incluye solo recursos registrados; no consulta precios automáticamente.</small></section>
}

type NodeItem={id:string;label:string;kind:string;address:string;x:number;y:number}
type LinkItem={id:string;from:string;to:string;label:string}
type Graph={nodes:NodeItem[];links:LinkItem[]}
const kinds=['Internet','VPC','Subred pública','Subred privada','Servidor web','Base de datos','Internet Gateway','Firewall','Usuario','Otro']
const colors:Record<string,string>={'Internet':'#85c9f2','VPC':'#cbb0ff','Subred pública':'#92dfcc','Subred privada':'#b8a7ff','Servidor web':'#a8dfff','Base de datos':'#e9c1fa','Internet Gateway':'#f4cc9a','Firewall':'#f3afbf','Usuario':'#c0d6ea','Otro':'#d1c5ef'}
const W=1000,H=560,NW=180,NH=70
const blank=():Graph=>({nodes:[],links:[]})
const clamp=(n:number,max:number)=>Math.max(8,Math.min(max-8,n))
function parseGraph(value:string):Graph {
 const g=JSON.parse(value) as Graph
 if(!g||!Array.isArray(g.nodes)||!Array.isArray(g.links))throw new Error('Diagrama inválido.')
 if(g.nodes.some(n=>!n||typeof n.id!=='string'||typeof n.label!=='string'||typeof n.kind!=='string'||typeof n.address!=='string'||!Number.isFinite(n.x)||!Number.isFinite(n.y))||g.links.some(l=>!l||typeof l.id!=='string'||typeof l.label!=='string'||!g.nodes.some(n=>n.id===l.from)||!g.nodes.some(n=>n.id===l.to)))throw new Error('Diagrama inválido.')
 return {nodes:g.nodes.map(n=>({...n,x:clamp(n.x,W-NW),y:clamp(n.y,H-NH)})),links:g.links}
}
function short(s:string,max=24){return s.length>max?s.slice(0,max-1)+'…':s}
function renderPng(g:Graph):string {
 const canvas=document.createElement('canvas');canvas.width=W*2;canvas.height=H*2
 const ctx=canvas.getContext('2d');if(!ctx)throw new Error('No se pudo generar la imagen.')
 ctx.scale(2,2);ctx.fillStyle='#ffffff';ctx.fillRect(0,0,W,H);ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=2
 for(const l of g.links){const a=g.nodes.find(n=>n.id===l.from),b=g.nodes.find(n=>n.id===l.to);if(!a||!b)continue;const ax=a.x+NW/2,ay=a.y+NH/2,bx=b.x+NW/2,by=b.y+NH/2;ctx.strokeStyle='#65758c';ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.stroke();ctx.font='14px Arial';const t=short(l.label,38);const tx=(ax+bx)/2,ty=(ay+by)/2-9;ctx.fillStyle='#ffffff';ctx.fillRect(tx-ctx.measureText(t).width/2-4,ty-9,ctx.measureText(t).width+8,18);ctx.fillStyle='#26364a';ctx.fillText(t,tx,ty)}
 for(const n of g.nodes){ctx.fillStyle='#f1f4f9';ctx.strokeStyle='#526782';ctx.beginPath();ctx.roundRect(n.x,n.y,NW,NH,8);ctx.fill();ctx.stroke();ctx.fillStyle='#26364a';ctx.font='bold 14px Arial';ctx.fillText(short(n.label),n.x+NW/2,n.y+18,NW-12);ctx.font='12px Arial';ctx.fillText(short(n.kind,28),n.x+NW/2,n.y+37,NW-12);ctx.fillText(short(n.address,28),n.x+NW/2,n.y+54,NW-12)}
 return canvas.toDataURL('image/png')
}
export function TopologyEditor({projectId,records}:{projectId:number;records:ProjectRecord[]}) {
 const [graph,setGraph]=useState<Graph>(blank),[title,setTitle]=useState(''),[desc,setDesc]=useState(''),[savedId,setSavedId]=useState<number|null>(null)
 const [selected,setSelected]=useState(''),[kind,setKind]=useState('Servidor web'),[from,setFrom]=useState(''),[to,setTo]=useState(''),[linkLabel,setLinkLabel]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false)
 const svg=useRef<SVGSVGElement>(null),drag=useRef<{id:string;dx:number;dy:number}|null>(null)
 const diagrams=records.filter(r=>r.section==='diagramas'&&r.data.grafo)
 const current=graph.nodes.find(n=>n.id===selected)
 function update(patch:Partial<NodeItem>){setGraph(g=>({...g,nodes:g.nodes.map(n=>n.id===selected?{...n,...patch}:n)}))}
 function add(){const id=crypto.randomUUID();const index=graph.nodes.length;setGraph(g=>({...g,nodes:[...g.nodes,{id,label:kind,kind,address:'',x:24+(index%5)*190,y:24+(Math.floor(index/5)%6)*84}]}));setSelected(id);setMessage('')}
 function connect(){if(!from||!to||from===to||!graph.nodes.some(n=>n.id===from)||!graph.nodes.some(n=>n.id===to))return;setGraph(g=>({...g,links:[...g.links,{id:crypto.randomUUID(),from,to,label:linkLabel.trim()}]}));setLinkLabel('')}
 function point(e:{clientX:number;clientY:number}){const m=svg.current?.getScreenCTM();return m?new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse()):null}
 function clear(){setGraph(blank());setTitle('');setDesc('');setSavedId(null);setSelected('');setFrom('');setTo('');setMessage('')}
 function load(id:string){if(!id){clear();return}const r=diagrams.find(r=>String(r.id)===id);if(!r)return;try{setGraph(parseGraph(r.data.grafo));setSavedId(r.id??null);setTitle(r.data.nombre);setDesc(r.data.descripcion||'');setSelected('');setFrom('');setTo('');setMessage('Diagrama cargado.')}catch{setMessage('No se pudo abrir este diagrama.')}}
 async function save(){if(!title.trim()||!graph.nodes.length){setMessage('Escribe un título y agrega al menos un componente.');return}setBusy(true);try{const data={nombre:title.trim(),descripcion:desc,grafo:JSON.stringify(graph),imagen:renderPng(graph)};if(savedId!==null&&await db.records.get(savedId)){await db.records.update(savedId,{data})}else{setSavedId(await db.records.add({projectId,section:'diagramas',data}))}setMessage('Diagrama guardado con imagen para el PDF.')}catch{setMessage('No se pudo guardar el diagrama.')}finally{setBusy(false)}}
 function download(){try{const a=document.createElement('a');a.href=renderPng(graph);a.download='topologia.png';a.click()}catch{setMessage('No se pudo exportar la imagen.')}}
 return <section className="panel cloud-tools topology"><h2><Network size={19}/> Diseñador de topologías</h2><p className="muted">Agrega componentes, arrástralos en el lienzo y conecta sus extremos. El diagrama es un diseño documental, no una configuración automática de AWS.</p>
 <div className="field-grid"><label>Diseño guardado<select value={savedId??''} onChange={e=>{if(window.confirm('¿Cambiar de diseño? Los cambios sin guardar se perderán.'))load(e.target.value)}}><option value="">Nuevo diagrama</option>{diagrams.map(r=><option key={r.id} value={r.id}>{r.data.nombre}</option>)}</select></label><label>Título<input value={title} onChange={e=>setTitle(e.target.value)}/></label><label className="full-field">Descripción<textarea rows={2} value={desc} onChange={e=>setDesc(e.target.value)}/></label></div>
 <div className="topology-toolbar"><label>Componente<select value={kind} onChange={e=>setKind(e.target.value)}>{kinds.map(k=><option key={k}>{k}</option>)}</select></label><button className="primary" onClick={add}><Plus size={16}/> Agregar</button></div>
 <div className="topology-scroll"><svg ref={svg} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Lienzo de topología editable" onPointerMove={e=>{const p=point(e),d=drag.current;if(!p||!d)return;setGraph(g=>({...g,nodes:g.nodes.map(n=>n.id===d.id?{...n,x:clamp(p.x-d.dx,W-NW),y:clamp(p.y-d.dy,H-NH)}:n)}))}} onPointerUp={()=>{drag.current=null}} onPointerCancel={()=>{drag.current=null}}>
 <defs><pattern id="topology-grid" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#655782"/></pattern></defs><rect width={W} height={H} fill="#18152d"/><rect width={W} height={H} fill="url(#topology-grid)"/>
 {!graph.nodes.length&&<text x={W/2} y={H/2} fill="#ded4f2" textAnchor="middle" fontSize="21">Agrega el primer componente</text>}
 {graph.links.map(l=>{const a=graph.nodes.find(n=>n.id===l.from),b=graph.nodes.find(n=>n.id===l.to);if(!a||!b)return null;const ax=a.x+NW/2,ay=a.y+NH/2,bx=b.x+NW/2,by=b.y+NH/2;return <g key={l.id}><line x1={ax} y1={ay} x2={bx} y2={by} stroke="#d0b8ff" strokeWidth="2"/><text x={(ax+bx)/2} y={(ay+by)/2-9} fill="#f1e4ff" stroke="#18152d" strokeWidth="5" paintOrder="stroke" fontSize="14" textAnchor="middle">{short(l.label,38)}</text></g>})}
 {graph.nodes.map(n=><g key={n.id} className="topology-node" onPointerDown={e=>{const p=point(e);if(!p)return;e.currentTarget.setPointerCapture(e.pointerId);drag.current={id:n.id,dx:p.x-n.x,dy:p.y-n.y};setSelected(n.id)}}><rect x={n.x} y={n.y} width={NW} height={NH} rx="9" fill="#29223f" stroke={colors[n.kind]||'#cbb0ff'} strokeWidth={selected===n.id?3:1.5}/><text x={n.x+NW/2} y={n.y+21} fill="#fff" fontWeight="600" fontSize="14" textAnchor="middle">{short(n.label)}</text><text x={n.x+NW/2} y={n.y+40} fill={colors[n.kind]||'#cbb0ff'} fontSize="12" textAnchor="middle">{short(n.kind,28)}</text><text x={n.x+NW/2} y={n.y+57} fill="#ded4f2" fontSize="12" textAnchor="middle">{short(n.address,28)}</text></g>)}
 </svg></div>
 <div className="field-grid"><label>Editar componente<select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Seleccionar</option>{graph.nodes.map(n=><option key={n.id} value={n.id}>{n.label}</option>)}</select></label>{current&&<><label>Nombre<input value={current.label} onChange={e=>update({label:e.target.value})}/></label><label>Tipo<select value={current.kind} onChange={e=>update({kind:e.target.value})}>{kinds.map(k=><option key={k}>{k}</option>)}</select></label><label>IP / CIDR<input value={current.address} onChange={e=>update({address:e.target.value})}/></label><label>Posición horizontal<input type="number" min={8} max={W-NW-8} value={Math.round(current.x)} onChange={e=>update({x:clamp(Number(e.target.value),W-NW)})}/></label><label>Posición vertical<input type="number" min={8} max={H-NH-8} value={Math.round(current.y)} onChange={e=>update({y:clamp(Number(e.target.value),H-NH)})}/></label><button className="delete" onClick={()=>{setGraph(g=>({nodes:g.nodes.filter(n=>n.id!==selected),links:g.links.filter(l=>l.from!==selected&&l.to!==selected)}));setSelected('');setFrom('');setTo('')}}><Trash2 size={16}/> Eliminar componente</button></>}</div>
 <h3>Conexiones</h3><div className="field-grid"><label>Origen<select value={from} onChange={e=>setFrom(e.target.value)}><option value="">Seleccionar</option>{graph.nodes.map(n=><option key={n.id} value={n.id}>{n.label}</option>)}</select></label><label>Destino<select value={to} onChange={e=>setTo(e.target.value)}><option value="">Seleccionar</option>{graph.nodes.map(n=><option key={n.id} value={n.id}>{n.label}</option>)}</select></label><label>Etiqueta / puerto<input value={linkLabel} onChange={e=>setLinkLabel(e.target.value)}/></label><button className="secondary" disabled={!from||!to||from===to} onClick={connect}><Plus size={16}/> Conectar</button></div>
 {graph.links.map(l=><div className="topology-link" key={l.id}><span>{graph.nodes.find(n=>n.id===l.from)?.label} — {graph.nodes.find(n=>n.id===l.to)?.label}</span><input aria-label="Etiqueta de conexión" value={l.label} onChange={e=>setGraph(g=>({...g,links:g.links.map(x=>x.id===l.id?{...x,label:e.target.value}:x)}))}/><button className="delete" aria-label="Eliminar conexión" onClick={()=>setGraph(g=>({...g,links:g.links.filter(x=>x.id!==l.id)}))}><Trash2 size={16}/></button></div>)}
 <div className="form-actions"><button className="primary" disabled={busy||!title.trim()||!graph.nodes.length} onClick={()=>void save()}><Save size={16}/> {busy?'Guardando…':'Guardar diagrama'}</button><button className="secondary" disabled={!graph.nodes.length} onClick={download}><Download size={16}/> Exportar PNG</button><button className="secondary" onClick={()=>{if(window.confirm('¿Comenzar un diagrama nuevo? Los cambios sin guardar se perderán.'))clear()}}>Nuevo diseño</button></div>{message&&<p role="status" className="muted">{message}</p>}</section>
}
