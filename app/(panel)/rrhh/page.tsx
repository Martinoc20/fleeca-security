import type { Metadata } from "next";
import { asc, desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { candidates, interviewQuestions, platformSettings } from "@/lib/db/schema";
import { can, canActOnRank, requirePageViewer } from "@/lib/server/viewer";
import { listRanks } from "@/lib/server/employees";
import { NoAccess } from "@/components/fleeca/ui";
import { HrClient } from "./hr-client";

export const metadata: Metadata = { title: "Recursos Humanos" };

export default async function HrPage() {
  const viewer = await requirePageViewer();
  if (!can(viewer, "rrhh.gestionar")) return <NoAccess />;
  const [rows, questions, rankList, [settings]] = await Promise.all([
    db.select().from(candidates).orderBy(desc(candidates.createdAt)),
    db.select().from(interviewQuestions).orderBy(asc(interviewQuestions.sortOrder), asc(interviewQuestions.id)),
    listRanks(),
    db.select({ applicationsOpen: platformSettings.applicationsOpen }).from(platformSettings).limit(1),
  ]);
  return (
    <HrClient
      candidates={rows.map((c) => ({
        id: c.id,
        fullName: c.fullName,
        discordUsername: c.discordUsername,
        phone: c.phone,
        age: c.age,
        experience: c.experience,
        availability: c.availability,
        motivation: c.motivation,
        status: c.status,
        source: c.source,
        interviewerName: c.interviewerName,
        interviewAnswers: c.interviewAnswers,
        interviewNotes: c.interviewNotes,
        score: c.score,
        employeeId: c.employeeId,
        interviewDate: c.interviewDate?.toISOString() ?? null,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
      }))}
      questions={questions.map((q) => ({ id: q.id, question: q.question, category: q.category, active: q.active }))}
      ranks={rankList}
      assignableRankIds={rankList.filter((r) => canActOnRank(viewer, r.position)).map((r) => r.id)}
      canCreateEmployee={can(viewer, "personal.crear")}
      applicationsOpen={settings?.applicationsOpen ?? false}
      interviewerName={viewer.employee?.fullName ?? viewer.name}
    />
  );
}
