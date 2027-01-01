import {NextResponse} from "next/server";
function disabled(){return NextResponse.json({error:"El inicio de sesión individual está deshabilitado en Fleeca Lab."},{status:404});}
export const GET=disabled;
export const POST=disabled;
