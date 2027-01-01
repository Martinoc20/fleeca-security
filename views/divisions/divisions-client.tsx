"use client";
import {useState} from "react";
import {Award,Building2,ClipboardList,Plus,Shield,Users,Zap,GraduationCap} from "lucide-react";
import {api,useAction} from "@/views/components/fleeca/feedback";
import {Badge,Button,EmptyState,PageHeader,Panel} from "@/views/components/fleeca/ui";
type Application={id:string;employee_name:string;division_code:string;opposition_title:string;status:string;created_at:string};
type Division={id:string;code:string;name:string;description:string;leader_name:string|null;leader_employee_id:string|null;member_count:number;is_member:boolean;open_opposition:{id:string;title:string;description:string;requirements:string}|null};
const icons:Record<string,typeof Shield>={PR:Users,TD:Shield,RRD:Zap,EPD:Award,IFA:GraduationCap};
export function DivisionsClient({divisions,applications,canManage,employeeId,hasEmployee}:{divisions:Division[];applications:Application[];canManage:boolean;employeeId:string|null;hasEmployee:boolean}){
 const [selected,setSelected]=useState<Division|null>(null);
 const [op,setOp]=useState({title:"",description:"",requirements:""});
 const [answers,setAnswers]=useState("");
 const [showCreate,setShowCreate]=useState(false);
 const {run,pending}=useAction();
 const refresh=()=>window.location.reload();
 const review=(id:string,status:"aceptada"|"rechazada")=>run(()=>api(`/api/divisiones/solicitudes/${id}`,{method:"PATCH",body:{status,note:null}}),status==="aceptada"?"Integrante incorporado a la división.":"Solicitud rechazada.").then(ok=>ok&&refresh());
 const create=()=>selected&&run(()=>api("/api/divisiones",{method:"POST",body:{divisionId:selected.id,...op}}),"Convocatoria creada.").then(v=>v&&refresh());
 const apply=(id:string)=>run(()=>api(`/api/divisiones/${id}/inscripcion`,{method:"POST",body:{answers:{presentacion:answers}}}),"Solicitud enviada.").then(v=>v&&refresh());
 return <div className="space-y-6">
  <PageHeader title="Divisiones" description="Conoce las divisiones de Fleeca Security y consulta sus convocatorias."/>
  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
   {divisions.map(d=>{const Icon=icons[d.code]??Building2;return <Panel key={d.id} className="p-5">
    <div className="flex items-start justify-between"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#eaf5ee] text-[#087c45]"><Icon size={23}/></div><Badge tone={d.open_opposition?"green":"gray"}>{d.open_opposition?"Oposición abierta":"Sin convocatoria"}</Badge></div>
    <p className="mt-4 text-xs font-bold tracking-widest text-[#087c45]">{d.code}</p><h2 className="mt-1 text-lg font-bold">{d.name}</h2><p className="mt-2 min-h-12 text-sm leading-6 text-gray-500">{d.description}</p>
    <div className="mt-4 flex flex-wrap gap-3 border-t pt-4 text-xs text-gray-500"><span className="flex items-center gap-1"><Users size={14}/>{d.member_count} integrantes</span><span>Líder: {d.leader_name??"Sin asignar"}</span></div>
    {d.open_opposition&&<div className="mt-4 rounded-xl bg-[#f4f8f5] p-3 dark:bg-[#202e24]"><b className="text-sm">{d.open_opposition.title}</b><p className="mt-1 text-xs text-gray-500">{d.open_opposition.description}</p><p className="mt-2 text-xs"><b>Requisitos:</b> {d.open_opposition.requirements||"Consultar con el líder."}</p>{hasEmployee&&!d.is_member&&<div className="mt-3 space-y-2"><textarea value={answers} onChange={e=>setAnswers(e.target.value)} placeholder="Cuéntanos por qué deseas ingresar..." className="w-full rounded-lg border bg-white p-2 text-xs dark:bg-[#17231b]"/><Button size="sm" onClick={()=>apply(d.open_opposition!.id)} loading={pending}>Postularme</Button></div>}</div>}
    {(canManage||d.leader_employee_id===employeeId)&&<Button className="mt-4" size="sm" variant="outline" onClick={()=>{setSelected(d);setShowCreate(true)}}><Plus size={14}/> Abrir oposición</Button>}
   </Panel>})}
  </div>
  {applications.some(a=>a.status==="pendiente")&&<section className="space-y-3"><h2 className="text-lg font-bold">Solicitudes pendientes</h2>{applications.filter(a=>a.status==="pendiente").map(a=><Panel key={a.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="font-semibold">{a.employee_name} · {a.division_code}</p><p className="mt-1 text-xs text-gray-500">{a.opposition_title} · {new Date(a.created_at).toLocaleDateString("es-CO")}</p></div><div className="flex gap-2"><Button size="sm" onClick={()=>review(a.id,"aceptada")} loading={pending}>Aceptar</Button><Button size="sm" variant="outline" onClick={()=>review(a.id,"rechazada")} loading={pending}>Rechazar</Button></div></Panel>)}</section>}
  {divisions.length===0&&<Panel className="p-6"><EmptyState icon={Building2} title="No hay divisiones configuradas" description="Ejecuta la migración 0009 para crear las divisiones iniciales."/></Panel>}
  {showCreate&&selected&&<div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4"><Panel className="w-full max-w-lg space-y-3 p-5"><div className="flex items-center justify-between"><h2 className="font-bold">Nueva oposición · {selected.code}</h2><button onClick={()=>setShowCreate(false)}>✕</button></div><input className="w-full rounded-lg border p-2 text-sm dark:bg-[#17231b]" placeholder="Nombre de la convocatoria" value={op.title} onChange={e=>setOp({...op,title:e.target.value})}/><textarea className="w-full rounded-lg border p-2 text-sm dark:bg-[#17231b]" placeholder="Descripción" value={op.description} onChange={e=>setOp({...op,description:e.target.value})}/><textarea className="w-full rounded-lg border p-2 text-sm dark:bg-[#17231b]" placeholder="Requisitos" value={op.requirements} onChange={e=>setOp({...op,requirements:e.target.value})}/><div className="flex justify-end gap-2"><Button variant="ghost" onClick={()=>setShowCreate(false)}>Cancelar</Button><Button onClick={create} loading={pending}>Publicar convocatoria</Button></div></Panel></div>}
 </div>
}
