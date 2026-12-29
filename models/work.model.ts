import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/models/db";
import { activities, activityParticipants, jobOrders, jobOrderParticipants } from "@/models/schema";

export async function listActivities() {
  return db.query.activities.findMany({ orderBy: desc(activities.performedAt), with: {
    vehicle: { columns: { id: true, model: true, plate: true } },
    image: { columns: { id: true, name: true, mimeType: true } },
    participants: { with: { employee: { columns: { id: true, fullName: true } } } },
  }});
}
export async function listJobOrders() {
  return db.query.jobOrders.findMany({ orderBy: desc(jobOrders.createdAt), with: {
    vehicle: { columns: { id: true, model: true, plate: true } },
    image: { columns: { id: true, name: true, mimeType: true } },
    participants: { with: { employee: { columns: { id: true, fullName: true } } } },
  }});
}
export async function createActivity(values: typeof activities.$inferInsert, employeeIds: string[]) {
  return db.transaction(async tx => {
    const [row] = await tx.insert(activities).values(values).returning({id: activities.id});
    if (employeeIds.length) await tx.insert(activityParticipants).values([...new Set(employeeIds)].map(employeeId => ({activityId: row.id, employeeId})));
    return row;
  });
}
export async function updateActivity(id: string, values: Partial<typeof activities.$inferInsert>, employeeIds?: string[]) {
  await db.transaction(async tx => {
    await tx.update(activities).set(values).where(eq(activities.id,id));
    if (employeeIds) {
      await tx.delete(activityParticipants).where(eq(activityParticipants.activityId,id));
      if (employeeIds.length) await tx.insert(activityParticipants).values([...new Set(employeeIds)].map(employeeId => ({activityId:id,employeeId})));
    }
  });
}
export async function deleteActivity(id: string) { await db.delete(activities).where(eq(activities.id,id)); }
export async function createJobOrder(values: typeof jobOrders.$inferInsert, employeeIds: string[]) {
  return db.transaction(async tx => {
    const [row] = await tx.insert(jobOrders).values(values).returning({id:jobOrders.id});
    if (employeeIds.length) await tx.insert(jobOrderParticipants).values([...new Set(employeeIds)].map(employeeId => ({jobOrderId:row.id,employeeId})));
    return row;
  });
}
export async function updateJobOrder(id: string, values: Partial<typeof jobOrders.$inferInsert>, employeeIds?: string[]) {
  await db.transaction(async tx => {
    await tx.update(jobOrders).set(values).where(eq(jobOrders.id,id));
    if (employeeIds) {
      await tx.delete(jobOrderParticipants).where(eq(jobOrderParticipants.jobOrderId,id));
      if (employeeIds.length) await tx.insert(jobOrderParticipants).values([...new Set(employeeIds)].map(employeeId => ({jobOrderId:id,employeeId})));
    }
  });
}
export async function deleteJobOrder(id: string) { await db.delete(jobOrders).where(eq(jobOrders.id,id)); }
