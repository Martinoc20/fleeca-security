import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { loadViewer, type Viewer } from "@/models/viewer.model";

export { can, canActOnRank, type Viewer } from "@/models/viewer.model";

/** Versión para Server Components: deduplicada por petición. */
export const getViewer = cache(async () => loadViewer(await headers()));

/** Para páginas del panel: exige sesión y cuenta aprobada. */
export async function requirePageViewer(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (viewer.accountStatus !== "aprobada") redirect("/cuenta");
  return viewer;
}
