import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/models/db";
import { employees, ranks, roadmapProposals, user } from "@/models/schema";
import type { ProposalCategory, ProposalStatus } from "@/lib/constants";

export type ProposalInsert = {
  employeeId: string;
  title: string;
  category: ProposalCategory;
  description: string;
};

export async function listProposals(employeeId?: string) {
  return db
    .select({
      id: roadmapProposals.id,
      title: roadmapProposals.title,
      category: roadmapProposals.category,
      description: roadmapProposals.description,
      status: roadmapProposals.status,
      reviewNote: roadmapProposals.reviewNote,
      createdAt: roadmapProposals.createdAt,
      reviewedAt: roadmapProposals.reviewedAt,
      employeeId: employees.id,
      employeeUserId: employees.userId,
      employeeName: employees.fullName,
      rankName: ranks.name,
      reviewerName: user.name,
    })
    .from(roadmapProposals)
    .innerJoin(employees, eq(employees.id, roadmapProposals.employeeId))
    .innerJoin(ranks, eq(ranks.id, employees.rankId))
    .leftJoin(user, eq(user.id, roadmapProposals.reviewedById))
    .where(employeeId ? eq(roadmapProposals.employeeId, employeeId) : undefined)
    .orderBy(desc(roadmapProposals.createdAt));
}

export async function getProposal(id: string) {
  const [row] = await db
    .select({
      id: roadmapProposals.id,
      title: roadmapProposals.title,
      category: roadmapProposals.category,
      description: roadmapProposals.description,
      status: roadmapProposals.status,
      employeeId: employees.id,
      employeeUserId: employees.userId,
      employeeName: employees.fullName,
    })
    .from(roadmapProposals)
    .innerJoin(employees, eq(employees.id, roadmapProposals.employeeId))
    .where(eq(roadmapProposals.id, id))
    .limit(1);
  return row ?? null;
}

export async function createProposal(values: ProposalInsert) {
  const [row] = await db.insert(roadmapProposals).values(values).returning({ id: roadmapProposals.id });
  return row;
}

export async function updateProposalStatus(
  id: string,
  status: ProposalStatus,
  reviewNote: string | null,
  reviewerId: string,
) {
  await db.update(roadmapProposals).set({
    status,
    reviewNote,
    reviewedById: reviewerId,
    reviewedAt: new Date(),
  }).where(eq(roadmapProposals.id, id));
}
