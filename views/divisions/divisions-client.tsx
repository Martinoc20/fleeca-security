"use client";
import {useState} from "react";
import {Award,Building2,Plus,Shield,Users,Zap,GraduationCap,Paperclip,ClipboardCheck} from "lucide-react";
import {api,useAction} from "@/views/components/fleeca/feedback";
import {Badge,Button,EmptyState,PageHeader,Panel} from "@/views/components/fleeca/ui";

type Question={id:string;label:string;required:boolean};
type Application={id:string;employee_name?:string;division_code:string;opposition_title:string;status:string;created_at:string;review_note?:string|null;answers?:Record<string,string>;attachment_count?:number;attachments?:{id:string;name:string;mime_type?:string|null}[]};
type Division={id:string;code:string;name:string;description:string;leader_name:string|null;leader_employee_id:string|null;member_count:number;is_member:boolean;open_opposition:{id:string;title:string;description:string;requirements:string;form_schema?:Question[]}|null};
const icons:Record<string,typeof Shield>={PR:Users,TD:Shield,RRD:Zap,EPD:Award,IFA:GraduationCap};
const statusLabel:Record<string,string>={pendiente:"En revisión",aceptada:"Aceptada",rechazada:"No aceptada"};
const statusTone:Record<string,"amber"|"green"|"rose"|"gray">={pendiente:"amber",aceptada:"green",rechazada:"rose"};
export function DivisionsClient({divisions,applications,myApplications,canManage,employeeId,hasEmployee}:{divisions:Division[];applications:Application[];myApplications:Application[];canManage:boolean;employeeId:string|null;hasEmployee:boolean}){
 const [selected,setSelected]=useState<Division|null>(null);
 const [activeDivisionId,setActiveDivisionId]=useState<string|null>(null);
 const activeDivision=divisions.find(d=>d.id===activeDivisionId)??null;
 const visibleDivisions=activeDivision?[activeDivision]:divisions;
 const [op,setOp]=useState({title:"",description:"",requirements:""});
 const [questions,setQuestions]=useState<Question[]>([]);
 const [questionLabel,setQuestionLabel]=useState("");
 const [answers,setAnswers]=useState<Record<string,string>>({});
 const [files,setFiles]=useState<File[]>([]);
 const [showCreate,setShowCreate]=useState(false);
 const [expandedReview,setExpandedReview]=useState<string|null>(null);
 const [applyingDivisionId,setApplyingDivisionId]=useState<string|null>(null);
 const {run,pending}=useAction();
 const refresh=()=>window.location.reload();
 const review=(id:string,status:"aceptada"|"rechazada")=>run(()=>api(`/api/divisiones/solicitudes/${id}`,{method:"PATCH",body:{status,note:null}}),status==="aceptada"?"Integrante incorporado a la división.":"Solicitud rechazada.").then(ok=>ok&&refresh());
 const create=()=>selected&&run(()=>api("/api/divisiones",{method:"POST",body:{divisionId:selected.id,...op,formSchema:questions}}),"Convocatoria creada.").then(v=>v&&refresh());
 const apply=(id:string)=>run(()=>{const form=new FormData();form.append("answers",JSON.stringify(answers));files.forEach(file=>form.append("files",file));return api(`/api/divisiones/${id}/inscripcion`,{form});},"Postulación enviada.").then(v=>v&&refresh());
 return <div className="space-y-6">
  <PageHeader title={activeDivision?activeDivision.name:"Divisiones"} description={activeDivision?`Estás viendo la división ${activeDivision.code}. Aquí se concentran sus convocatorias y solicitudes.`:"Explora las divisiones, revisa sus convocatorias y consulta el estado de tus postulaciones."} action={activeDivision?<Button size="sm" variant="ghost" onClick={()=>setActiveDivisionId(null)}>← Volver a divisiones</Button>:undefined}/>
  {hasEmployee&&<Panel className="space-y-3 p-5">
   <div className="flex items-center gap-2"><ClipboardCheck size={18} className="text-[#087c45]"/><h2 className="font-bold">Mis postulaciones</h2></div>
   {myApplications.length===0?<p className="text-sm text-gray-500">Todavía no has enviado postulaciones.</p>:<div className="divide-y dark:divide-[#29382e]">
    {myApplications.map(a=><div key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
     <div><p className="text-sm font-semibold">{a.division_code} · {a.opposition_title}</p><p className="mt-1 text-xs text-gray-500">{new Date(a.created_at).toLocaleDateString("es-CO")} · {a.attachment_count??0} adjunto(s)</p>{a.review_note&&<p className="mt-1 text-xs text-gray-600 dark:text-gray-300">Observación: {a.review_note}</p>}</div>
     <Badge tone={statusTone[a.status]??"gray"}>{statusLabel[a.status]??a.status}</Badge>
    </div>)}
   </div>}
  </Panel>}
  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
   {visibleDivisions.map(d=>{const Icon=icons[d.code]??Building2;const questions=d.open_opposition?.form_schema??[];return <Panel key={d.id} className="fleeca-card-enter p-5">
    <div className="flex items-start justify-between"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#eaf5ee] text-[#087c45]"><Icon size={23}/></div><Badge tone={d.open_opposition?"green":"gray"}>{d.open_opposition?"Oposición abierta":"Sin convocatoria"}</Badge></div>
    <p className="mt-4 text-xs font-bold tracking-widest text-[#087c45]">{d.code}</p><h2 className="mt-1 text-lg font-bold">{d.name}</h2>
    {!activeDivision&&<Button className="mt-3" size="sm" variant="ghost" onClick={()=>setActiveDivisionId(d.id)}>Entrar a la división →</Button>}<p className="mt-2 min-h-12 text-sm leading-6 text-gray-500">{d.description}</p>
    <div className="mt-4 flex flex-wrap gap-3 border-t pt-4 text-xs text-gray-500"><span className="flex items-center gap-1"><Users size={14}/>{d.member_count} integrantes</span><span>Líder: {d.leader_name??"Sin asignar"}</span></div>
    {d.open_opposition&&<div className="mt-4 space-y-3 rounded-xl bg-[#f4f8f5] p-3 dark:bg-[#202e24]">
     <div><b className="text-sm">{d.open_opposition.title}</b><p className="mt-1 text-xs text-gray-500">{d.open_opposition.description}</p><p className="mt-2 text-xs"><b>Requisitos:</b> {d.open_opposition.requirements||"Consultar con el líder."}</p></div>
     {hasEmployee&&!d.is_member&&<div className="space-y-2 border-t border-[#dce9df] pt-3 dark:border-[#35473a]">
      <Button size="sm" disabled={!d.open_opposition} onClick={()=>setApplyingDivisionId(applyingDivisionId===d.id?null:d.id)}>{applyingDivisionId===d.id?"Cerrar formulario":"Postularme"}</Button>
      {!d.open_opposition&&<p className="text-xs text-gray-500">El líder todavía no ha abierto una convocatoria para esta división.</p>}
      {applyingDivisionId===d.id&&d.open_opposition&&<>
      <p className="text-xs font-semibold">Formulario de postulación</p>
      {questions.length?questions.map(q=><label key={q.id} className="block space-y-1 text-xs"><span>{q.label}{q.required?" *":""}</span><textarea required={q.required} value={answers[q.id]??""} onChange={e=>setAnswers(v=>({...v,[q.id]:e.target.value}))} className="w-full rounded-lg border bg-white p-2 text-xs dark:bg-[#17231b]"/></label>):<label className="block space-y-1 text-xs"><span>Presentación</span><textarea value={answers.presentacion??""} onChange={e=>setAnswers(v=>({...v,presentacion:e.target.value}))} placeholder="Cuéntanos por qué deseas ingresar..." className="w-full rounded-lg border bg-white p-2 text-xs dark:bg-[#17231b]"/></label>}
      <label className="block space-y-1 text-xs"><span className="flex items-center gap-1"><Paperclip size={13}/> Imágenes o documentos (máx. 4 MB en total)</span><input type="file" multiple accept="image/png,image/jpeg,image/gif,image/webp,application/pdf" onChange={e=>setFiles(Array.from(e.target.files??[]))} className="block w-full text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-white file:px-3 file:py-2 dark:file:bg-[#17231b]"/></label>
      {files.length>0&&<p className="text-[11px] text-gray-500">{files.map(f=>f.name).join(" · ")}</p>}
      <Button size="sm" onClick={()=>apply(d.open_opposition!.id)} loading={pending}>Enviar postulación</Button>
      </>}
     </div>}
    </div>}
    {(canManage||d.leader_employee_id===employeeId)&&<Button className="mt-4" size="sm" variant="ghost" onClick={()=>{setSelected(d);setShowCreate(true);setQuestions([]);setOp({title:"",description:"",requirements:""});}}><Plus size={14}/> Abrir oposición</Button>}
   </Panel>})}
  </div>
  {applications.some(a=>a.status==="pendiente")&&<section className="space-y-3"><h2 className="text-lg font-bold">Solicitudes por revisar</h2>{applications.filter(a=>a.status==="pendiente").map(a=><Panel key={a.id} className="space-y-3 p-4">
   <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-semibold">{a.employee_name} · {a.division_code}</p><p className="mt-1 text-xs text-gray-500">{a.opposition_title} · {new Date(a.created_at).toLocaleDateString("es-CO")}</p></div><div className="flex gap-2"><Button size="sm" onClick={()=>review(a.id,"aceptada")} loading={pending}>Aceptar</Button><Button size="sm" variant="ghost" onClick={()=>review(a.id,"rechazada")} loading={pending}>Rechazar</Button></div></div>
   {a.answers&&<><button className="text-xs font-semibold text-[#087c45]" onClick={()=>setExpandedReview(expandedReview===a.id?null:a.id)}>Ver respuestas y adjuntos</button>{expandedReview===a.id&&<div className="space-y-2 rounded-lg bg-gray-50 p-3 text-xs dark:bg-[#202e24]">{Object.entries(a.answers).map(([k,v])=><p key={k}><b>{k}:</b> {v}</p>)}{a.attachments?.map(file=><a key={file.id} href={`/api/archivos/${file.id}`} target="_blank" rel="noreferrer" className="block text-[#087c45] underline">{file.name}</a>)}</div>}</>}
  </Panel>)}</section>}
  {divisions.length===0&&<Panel className="p-6"><EmptyState icon={Building2} title="No hay divisiones configuradas" description="Ejecuta la migración 0009 para crear las divisiones iniciales."/></Panel>}
  {showCreate&&selected&&<div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4"><Panel className="fleeca-dialog-enter max-h-[90vh] w-full max-w-lg space-y-3 overflow-y-auto p-5"><div className="flex items-center justify-between"><h2 className="font-bold">Nueva oposición · {selected.code}</h2><button onClick={()=>setShowCreate(false)}>✕</button></div>
   <input className="w-full rounded-lg border p-2 text-sm dark:bg-[#17231b]" placeholder="Nombre de la convocatoria" value={op.title} onChange={e=>setOp({...op,title:e.target.value})}/>
   <textarea className="w-full rounded-lg border p-2 text-sm dark:bg-[#17231b]" placeholder="Descripción" value={op.description} onChange={e=>setOp({...op,description:e.target.value})}/>
   <textarea className="w-full rounded-lg border p-2 text-sm dark:bg-[#17231b]" placeholder="Requisitos" value={op.requirements} onChange={e=>setOp({...op,requirements:e.target.value})}/>
   <div className="space-y-2 rounded-xl border p-3"><p className="text-sm font-semibold">Preguntas del formulario</p>{questions.map((q,i)=><div key={q.id} className="flex items-center justify-between gap-2 text-xs"><span>{i+1}. {q.label}</span><button onClick={()=>setQuestions(v=>v.filter(x=>x.id!==q.id))} className="text-red-500">Quitar</button></div>)}<div className="flex gap-2"><input value={questionLabel} onChange={e=>setQuestionLabel(e.target.value)} placeholder="Nueva pregunta" className="min-w-0 flex-1 rounded-lg border p-2 text-xs dark:bg-[#17231b]"/><Button size="sm" disabled={!questionLabel.trim()||questions.length>=8} onClick={()=>{setQuestions(v=>[...v,{id:`q_${Date.now()}`,label:questionLabel.trim(),required:true}]);setQuestionLabel("");}}>Añadir</Button></div><p className="text-[11px] text-gray-500">Las preguntas se mostrarán a quienes se postulen.</p></div>
   <div className="flex justify-end gap-2"><Button variant="ghost" onClick={()=>setShowCreate(false)}>Cancelar</Button><Button onClick={create} loading={pending}>Publicar convocatoria</Button></div>
  </Panel></div>}
 </div>
}
