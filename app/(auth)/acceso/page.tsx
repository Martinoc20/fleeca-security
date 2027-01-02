"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {ShieldCheck,LockKeyhole} from "lucide-react";
import {Panel,Button} from "@/views/components/fleeca/ui";

export default function AccessPage(){
 const [password,setPassword]=useState("");
 const [error,setError]=useState("");
 const [pending,setPending]=useState(false);
 const router=useRouter();
 async function submit(e:React.FormEvent){
  e.preventDefault();setPending(true);setError("");
  try{
   const r=await fetch("/api/acceso",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password})});
   const data=await r.json();
   if(!r.ok) throw new Error(data.error??"No se pudo validar la clave.");
   router.replace("/");router.refresh();
  }catch(e){setError(e instanceof Error?e.message:"Error de acceso.");}
  finally{setPending(false);}
 }
 return <Panel className="w-full max-w-md p-8">
  <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#eaf5ee] text-[#087c45]"><ShieldCheck size={28}/></div>
  <h1 className="mt-5 text-center text-xl font-bold">Fleeca Lab</h1>
  <p className="mt-2 text-center text-sm text-gray-500">Entorno privado de pruebas. Introduce la clave de acceso.</p>
  <form onSubmit={submit} className="mt-6 space-y-4">
   <label className="block text-xs font-semibold">Clave privada</label>
   <div className="relative"><LockKeyhole size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"/><input autoFocus type="password" required value={password} onChange={e=>setPassword(e.target.value)} className="h-11 w-full rounded-xl border border-[#dce7df] bg-white pl-10 pr-3 text-sm outline-none focus:border-[#087c45] dark:border-[#35473a] dark:bg-[#101a14]" placeholder="Clave de Fleeca Lab"/></div>
   {error&&<p role="alert" className="text-xs text-rose-600">{error}</p>}
   <Button type="submit" loading={pending} className="w-full">Entrar a Fleeca Lab</Button>
  </form>
 </Panel>;
}
