import "server-only";
import { asc, sql } from "drizzle-orm";
import { db } from "@/models/db";
import { roadmapVersions } from "@/models/schema";

export type RoadmapVersionInput = {
  version: string;
  title: string;
  description: string;
  status: string;
  current: boolean;
  featured: boolean;
  icon: string;
  items: string[];
  sortOrder: number;
};

export async function listRoadmapVersions() {
  return db.select().from(roadmapVersions).orderBy(asc(roadmapVersions.sortOrder), asc(roadmapVersions.version));
}

export async function saveRoadmapVersions(values: RoadmapVersionInput[], actorId: string) {
  await db.transaction(async (tx) => {
    for (const [index, value] of values.entries()) {
      await tx.insert(roadmapVersions).values({
        ...value,
        sortOrder: index,
        updatedById: actorId,
      }).onConflictDoUpdate({
        target: roadmapVersions.version,
        set: {
          title: value.title,
          description: value.description,
          status: value.status,
          current: value.current,
          featured: value.featured,
          icon: value.icon,
          items: value.items,
          sortOrder: index,
          updatedById: actorId,
          updatedAt: new Date(),
        },
      });
    }
    const keep = values.map((value) => value.version);
    if (keep.length) {
      await tx.delete(roadmapVersions).where(
        // Delete versions removed from the authoritative editor payload.
        // SQL array comparison is parameterized by Drizzle.
        sql`${roadmapVersions.version} NOT IN (${sql.join(keep.map((v) => sql`${v}`), sql`, `)})`,
      );
    } else {
      await tx.delete(roadmapVersions);
    }
  });
}
