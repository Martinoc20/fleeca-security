import {createHmac,timingSafeEqual} from "node:crypto";
import {NextResponse} from "next/server";
import {cookies} from "next/headers";

const COOKIE="fleeca_lab_access";
function tokenFor(password:string){return createHmac("sha256","fleeca-lab-access-v1").update(password).digest("hex");}
export async function POST(req:Request){
 const configured=process.env.FLEECA_LAB_ACCESS_PASSWORD;
 if(!configured) return NextResponse.json({error:"Falta configurar FLEECA_LAB_ACCESS_PASSWORD en las variables de entorno de Fleeca Lab."},{status:503});
 let body:unknown;
 try{body=await req.json();}catch{return NextResponse.json({error:"Solicitud inválida."},{status:400});}
 const password=typeof body==="object"&&body!==null&&"password" in body&&typeof body.password==="string"?body.password:"";
 const a=Buffer.from(password),b=Buffer.from(configured);
 const valid=a.length===b.length&&timingSafeEqual(a,b);
 if(!valid) return NextResponse.json({error:"Clave incorrecta."},{status:401});
 const jar=await cookies();
 jar.set(COOKIE,tokenFor(configured),{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"strict",path:"/",maxAge:60*60*24*14});
 return NextResponse.json({ok:true});
}
export async function DELETE(){
 const jar=await cookies();jar.delete(COOKIE);
 return NextResponse.json({ok:true});
}
