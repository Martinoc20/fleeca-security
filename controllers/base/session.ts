import "server-only";
import {cache} from "react";
import {getLabViewer} from "@/lib/lab-viewer";
import type {Viewer} from "@/lib/permissions";
export {can,canActOnRank,type Viewer} from "@/models/viewer.model";
/** En Fleeca Lab la identidad es compartida y la puerta de entrada la controla proxy.ts. */
export const getViewer=cache(async()=>getLabViewer());
export async function requirePageViewer():Promise<Viewer>{return getLabViewer();}
