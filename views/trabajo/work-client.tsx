"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { BriefcaseBusiness, ClipboardCheck, Plus, Trash2, Pencil, ImageIcon } from "lucide-react";
import { Button, EmptyState, PageHeader, Panel, Badge } from "@/views/components/fleeca/ui";
import { Modal } from "@/views/components/fleeca/feedback";
type Row={id:string;title:string;description:string|null;vehicleId:string|null;vehicleLabel:string|null;imageFileId:string|null;performedAt:string;status:string;participants:{id:string;name:string}[]};
type Opt={id:string;name:string};
export function WorkClient({kind,canManage,rows,employees,vehicles}:{kind:"activity"|"job";canManage:boolean;rows:Row[];employees:Opt[];vehicles:Opt[]}) {
 const router=useRouter(); const [open,setOpen]=useState(false); const [edit,setEdit]=useState<Row|null>(null);
 const activity=kind==="activity", title=activity?"Actividades":"Encargos", endpoint=activity?"/api/actividades":"/api/encargos";
 async function remove(id:string){if(!confirm("¿Eliminar este registro?"))return;const r=await fetch(endpoint+"/"+id,{method:"DELETE"});if(r.ok)router.refresh();}
 return <div className="space-y-5">
  <PageHeader title={title} description={activity?"Registro de trabajos realizados por el personal.":"Control y seguimiento de encargos asignados."} action={canManage&&<Button onClick={()=>{setEdit(null);setOpen(true)}}><Plus size={16}/> Nuevo registro</Button>}/>
  <div className="grid gap-3 sm:grid-cols-2"><Panel className="p-4"><p className="text-xs text-gray-500">Registros</p><p className="mt-1 text-2xl font-bold">{rows.length}</p></Panel><Panel className="p-4"><p className="text-xs text-gray-500">Con evidencia fotográfica</p><p className="mt-1 text-2xl font-bold">{rows.filter(r=>r.imageFileId).length}</p></Panel></div>
  {rows.length===0?<Panel><EmptyState icon={activity?ClipboardCheck:BriefcaseBusiness} title={activity?"No hay actividades registradas":"No hay encargos registrados"} description={canManage?"Cuando registres el primero aparecerá aquí.":undefined}/></Panel>:<div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{rows.map(r=><Panel key={r.id} className="overflow-hidden p-4">
   {r.imageFileId?<img src={"/api/archivos/"+r.imageFileId} alt="Evidencia del registro" className="mb-3 h-40 w-full rounded-xl object-cover"/>:<div className="mb-3 grid h-24 place-items-center rounded-xl bg-[#f3f7f4] text-gray-400 dark:bg-[#202e24]"><ImageIcon/></div>}
   <div className="flex items-start justify-between gap-2"><h3 className="text-sm font-bold">{r.title}</h3>{!activity&&<Badge status={r.status}>{({pendiente:"Pendiente",en_progreso:"En progreso",completado:"Completado",cancelado:"Cancelado"} as Record<string,string>)[r.status]??r.status}</Badge>}</div>
   {r.description&&<p className="mt-2 whitespace-pre-line text-xs text-gray-500">{r.description}</p>}
   <p className="mt-3 text-xs text-gray-500">Vehículo: {r.vehicleLabel??"No asignado"}</p><p className="mt-1 text-xs text-gray-500">Participantes: {r.participants.map(p=>p.name).join(", ")||"Ninguno"}</p>
   <div className="mt-3 flex justify-end gap-2">{canManage&&<><Button size="sm" variant="outline" onClick={()=>{setEdit(r);setOpen(true)}}><Pencil size={13}/> Editar</Button><Button size="sm" variant="outline" onClick={()=>remove(r.id)}><Trash2 size={13}/></Button></>}</div>
  </Panel>)}</div>}
  {open&&<WorkForm kind={kind} row={edit} employees={employees} vehicles={vehicles} onClose={()=>setOpen(false)}/>}
 </div>;
}
function WorkForm({kind,row,employees,vehicles,onClose}:{kind:"activity"|"job";row:Row|null;employees:Opt[];vehicles:Opt[];onClose:()=>void}){
 const router=useRouter();const [busy,setBusy]=useState(false);const [selected,setSelected]=useState<string[]>(row?.participants.map(p=>p.id)??[]);
 const [title,setTitle]=useState(row?.title??"");const [description,setDescription]=useState(row?.description??"");const [vehicle,setVehicle]=useState(row?.vehicleId??"");const [status,setStatus]=useState(row?.status??"pendiente");
 const submit=async(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();setBusy(true);try{const fd=new FormData(e.currentTarget);fd.set("title",title);fd.set("description",description);fd.set("vehicleId",vehicle);fd.set("status",status);fd.set("participants",JSON.stringify(selected));const endpoint=(kind==="activity"?"/api/actividades":"/api/encargos")+(row?"/"+row.id:"");const res=await fetch(endpoint,{method:row?"PATCH":"POST",body:fd});if(!res.ok){const data=await res.json().catch(()=>({}));alert(data.error??"No se pudo guardar.");return;}onClose();router.refresh();}finally{setBusy(false);}};
 const types=["Instalación de alarmas","Reparación de cámaras","Reabastecimiento de ATM","Servicio de escolta"];
 return <Modal open onClose={onClose} title={row?"Editar registro":kind==="activity"?"Registrar actividad":"Crear encargo"}>
  <form onSubmit={submit} className="space-y-4">
   {kind==="activity"?<label className="block text-xs font-medium">Actividad<select name="type" defaultValue={row?.title??types[0]} className="mt-1 h-10 w-full rounded-lg border bg-transparent px-3">{types.map(t=><option key={t}>{t}</option>)}</select></label>:<><label className="block text-xs font-medium">Título<input required minLength={2} maxLength={120} value={title} onChange={e=>setTitle(e.target.value)} className="mt-1 h-10 w-full rounded-lg border bg-transparent px-3"/></label><label className="block text-xs font-medium">Estado<select value={status} onChange={e=>setStatus(e.target.value)} className="mt-1 h-10 w-full rounded-lg border bg-transparent px-3"><option value="pendiente">Pendiente</option><option value="en_progreso">En progreso</option><option value="completado">Completado</option><option value="cancelado">Cancelado</option></select></label></>}
   <label className="block text-xs font-medium">Descripción<textarea value={description} onChange={e=>setDescription(e.target.value)} maxLength={2000} rows={3} className="mt-1 w-full rounded-lg border bg-transparent p-3"/></label>
   <label className="block text-xs font-medium">Vehículo<select value={vehicle} onChange={e=>setVehicle(e.target.value)} className="mt-1 h-10 w-full rounded-lg border bg-transparent px-3"><option value="">Sin vehículo</option>{vehicles.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
   <div><p className="mb-2 text-xs font-medium">Participantes</p><div className="max-h-36 overflow-y-auto rounded-lg border p-2">{employees.map(e=><label key={e.id} className="flex items-center gap-2 p-1.5 text-xs"><input type="checkbox" checked={selected.includes(e.id)} onChange={ev=>setSelected(ev.target.checked?[...selected,e.id]:selected.filter(x=>x!==e.id))}/>{e.name}</label>)}</div></div>
   <label className="block text-xs font-medium">Imagen de evidencia (máx. 2 MB)<input name="image" type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="mt-1 block w-full text-xs"/></label>
   <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onClose}>Cancelar</Button><Button type="submit" disabled={busy}>{busy?"Guardando…":"Guardar"}</Button></div>
  </form>
 </Modal>;
}
