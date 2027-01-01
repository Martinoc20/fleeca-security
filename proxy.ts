import {createHmac,timingSafeEqual} from "node:crypto";
import {NextResponse,type NextRequest} from "next/server";

const COOKIE="fleeca_lab_access";
function expectedToken(){
 const password=process.env.FLEECA_LAB_ACCESS_PASSWORD;
 return password?createHmac("sha256","fleeca-lab-access-v1").update(password).digest("hex"):null;
}
function safeEqual(a:string,b:string){
 const x=Buffer.from(a),y=Buffer.from(b);
 return x.length===y.length&&timingSafeEqual(x,y);
}
export function proxy(request:NextRequest){
 const {pathname}=request.nextUrl;
 if(pathname==="/api/acceso"||pathname==="/acceso"||pathname.startsWith("/_next/")||pathname==="/favicon.ico"||/\.(?:png|svg|jpg|jpeg|webp|ico|css|js|woff2?)$/i.test(pathname)) return NextResponse.next();
 const expected=expectedToken();
 const supplied=request.cookies.get(COOKIE)?.value??"";
 if(expected&&safeEqual(supplied,expected)) return NextResponse.next();
 if(pathname.startsWith("/api/")) return NextResponse.json({error:"Acceso privado requerido."},{status:401});
 const url=new URL("/acceso",request.url);
 return NextResponse.redirect(url);
}
export const config={matcher:["/:path*"]};
