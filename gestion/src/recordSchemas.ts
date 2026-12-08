export interface Field {
  key: string; label: string; type?: 'text'|'textarea'|'date'|'number'|'select'|'reference'|'image'; options?: string[]; sections?: string[]; required?: boolean
}
export interface Schema { id: string; title: string; fields: Field[]; description?: string }
const t = (key: string, label: string, required = false): Field => ({ key,label,required })
const long = (key: string, label: string): Field => ({key,label,type:'textarea'})
const sel = (key: string,label: string,options: string[]): Field => ({key,label,type:'select',options})
const ref = (key: string,label: string,sections: string[]): Field => ({key,label,type:'reference',sections})
const date = (key: string,label: string): Field => ({key,label,type:'date'})
const image: Field = {key:'imagen',label:'Imagen o captura',type:'image'}
const reqs = ['rf','rnf']
const control = () => ref('control','Control asociado',['controles'])
const requirement = () => ref('requerimiento','Requerimiento asociado',reqs)
const evidence = () => ref('evidencia','Evidencia asociada',['evidencias'])
const riskScale = ['1','2','3','4','5']
export const groups: Record<string, Schema[]> = {
 'Problemática': [
  {id:'problema',title:'Contexto y alcance',fields:[t('nombre','Título',true),long('contexto','Contexto del problema'),long('procesos','Procesos afectados'),long('necesidades','Necesidades críticas'),long('alcance','Alcance'),long('objetivo','Objetivo')]},
  {id:'actores',title:'Actores',fields:[t('nombre','Actor',true),long('funcion','Función e impacto')]},
  {id:'caracteristicas',title:'Características',fields:[t('nombre','Característica',true),long('descripcion','Descripción y relación con el diseño')]},
  {id:'dependencias',title:'Dependencias',fields:[t('nombre','Dependencia',true),long('impacto','Impacto en la arquitectura')]},
  {id:'limitaciones',title:'Limitaciones',fields:[t('nombre','Limitación',true),long('impacto','Impacto en la arquitectura')]}
 ],
 'Requerimientos': [
  {id:'rf',title:'Funcionales',fields:[t('codigo','Identificador (RF-XX)',true),t('nombre','Requerimiento',true),long('descripcion','Descripción'),long('criterio','Criterio de aceptación')]},
  {id:'rnf',title:'No funcionales',fields:[t('codigo','Identificador (RNF-XX)',true),t('nombre','Requerimiento',true),sel('categoria','Categoría',['Seguridad','Disponibilidad','Rendimiento','Otra']),long('descripcion','Descripción'),long('criterio','Criterio de aceptación')]}
 ],
 'Análisis cloud': [
  {id:'proveedores',title:'Proveedores',fields:[t('nombre','Proveedor',true),long('servicios','Servicios equivalentes y capacidades'),long('seguridad','Seguridad'),long('disponibilidad','Disponibilidad'),t('costo','Costo mensual estimado (USD)'),t('fuente','Fuente oficial / enlace'),long('beneficios','Beneficios'),long('limitaciones','Limitaciones'),long('riesgos','Riesgos')]},
  {id:'costos',title:'Calculadora de costos',description:'Precios unitarios en USD según cotización. Registra las unidades mensuales estimadas (por ejemplo, horas de EC2).',fields:[t('nombre','Recurso',true),ref('proveedor','Proveedor asociado',['proveedores']),t('unidad','Unidad de cobro (hora, GB-mes, etc.)'),{key:'cantidad',label:'Cantidad mensual',type:'number',required:true},{key:'precio',label:'Precio por unidad (USD)',type:'number',required:true},t('fuente','Fuente / enlace'),long('notas','Supuestos de la estimación')]},
  {id:'seleccion',title:'Selección y justificación',fields:[t('nombre','Decisión',true),ref('proveedor','Proveedor elegido',['proveedores']),long('justificacion','Justificación frente a RF/RNF'),long('gobierno','Alineación con Gobierno TI')]}
 ],
 'Topología': [
  {id:'componentes',title:'Componentes',fields:[t('nombre','Nombre del recurso',true),t('tipo','Tipo de recurso'),t('region','Región / zona'),t('direccion','IP / CIDR'),long('funcion','Función y protección'),long('configuracion','Configuración')]},
  {id:'reglas',title:'Reglas y rutas',fields:[t('nombre','Regla / tabla',true),t('origen','Origen'),t('destino','Destino'),t('protocolo','Protocolo / puerto'),t('accion','Acción / objetivo'),long('justificacion','Justificación')]},
  {id:'disponibilidad',title:'Disponibilidad y respaldo',fields:[t('nombre','Medida',true),long('descripcion','Configuración y justificación'),evidence()]},
  {id:'diagramas',title:'Diagramas',fields:[t('nombre','Título del diagrama',true),long('descripcion','Descripción'),image]}
 ],
 'Controles NIST': [{id:'controles',title:'Controles',fields:[t('codigo','Código del control',true),t('nombre','Nombre del control',true),t('normativa','Normativa / versión'),sel('capa','Capa',['Identidad','Red','Aplicación','Proveedor','Sistema operativo']),long('riesgo','Riesgo mitigado'),long('aplicacion','Punto de aplicación y configuración'),long('justificacion','Justificación e impacto'),requirement(),sel('estado','Estado',['Pendiente','En progreso','Implementado','Verificado']),evidence()]}],
 'Bitácora': [{id:'bitacora',title:'Implementación',fields:[t('nombre','Actividad / configuración',true),date('fecha','Fecha'),t('responsable','Responsable'),t('servidor','Servidor / recurso'),ref('tarea','Tarea asociada',['tareas']),long('comando','Comando o archivo aplicado'),long('resultado','Resultado obtenido'),long('justificacion','Justificación técnica'),control(),evidence()]}],
 'Evidencias': [{id:'evidencias',title:'Evidencias',description:'No adjuntes claves privadas, contraseñas, secretos MFA, códigos QR ni códigos de recuperación.',fields:[t('codigo','Identificador'),t('nombre','Título de la evidencia',true),date('fecha','Fecha'),t('componente','Componente / servidor'),long('descripcion','Descripción'),ref('tarea','Tarea asociada',['tareas']),control(),long('comando','Comando / configuración'),long('resultado','Resultado observado'),image]}],
 'Pruebas técnicas': [
  {id:'pruebas',title:'Pruebas',fields:[t('codigo','Identificador de prueba',true),t('nombre','Objetivo / prueba',true),date('fecha','Fecha'),long('comando','Comando ejecutado'),long('esperado','Resultado esperado'),long('obtenido','Resultado obtenido'),sel('estado','Estado',['Pendiente','Aprobada','Fallida']),requirement(),control(),evidence()]},
  {id:'hallazgos',title:'Hallazgos',fields:[t('nombre','Hallazgo',true),sel('clasificacion','Clasificación',['Falla','Desviación','Comportamiento esperado','Riesgo']),ref('prueba','Prueba asociada',['pruebas']),requirement(),control(),long('descripcion','Descripción e impacto'),long('correccion','Corrección o mejora')]}
 ],
 'Riesgos y mejoras': [
  {id:'riesgos',title:'Riesgos residuales',fields:[t('nombre','Riesgo',true),long('descripcion','Descripción'),sel('probabilidad','Probabilidad (1–5)',riskScale),sel('impacto','Impacto (1–5)',riskScale),long('impactoOperativo','Impacto operativo y continuidad'),control(),long('tratamiento','Tratamiento / medida'),sel('estado','Estado',['Abierto','En tratamiento','Aceptado','Cerrado'])]},
  {id:'cia',title:'Análisis CIA',fields:[t('nombre','Evaluación',true),sel('dimension','Dimensión',['Confidencialidad','Integridad','Disponibilidad']),control(),ref('prueba','Prueba asociada',['pruebas']),long('analisis','Análisis e impacto operativo'),sel('estado','Estado',['Pendiente','Parcial','Verificada'])]},
  {id:'gobierno',title:'Gobierno TI',fields:[t('nombre','Dimensión / aspecto',true),long('analisis','Coherencia con Gobierno TI'),long('impacto','Impacto y justificación'),control(),evidence()]},
  {id:'mejoras',title:'Acciones de mejora',fields:[t('nombre','Acción de mejora',true),long('descripcion','Descripción y fundamento'),control(),ref('hallazgo','Hallazgo asociado',['hallazgos']),long('impacto','Impacto esperado'),t('responsable','Responsable'),sel('estado','Estado',['Propuesta','En progreso','Completada'])]}
 ]
}
export const schemas = Object.values(groups).flat()
export const recordLabel = (r: {data:Record<string,string>}) => [r.data.codigo,r.data.nombre].filter(Boolean).join(' · ') || 'Sin título'
