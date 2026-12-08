export function costAmount(data: Record<string,string>): number | null {
 const q=data.cantidad?.trim(), p=data.precio?.trim()
 if(!q||!p)return null
 const a=Number(q), b=Number(p), total=a*b
 return Number.isFinite(total)&&a>=0&&b>=0?total:null
}
export const money=(n:number)=>new Intl.NumberFormat('es-CL',{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:2}).format(n)
