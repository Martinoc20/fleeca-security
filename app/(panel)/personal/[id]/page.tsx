import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { desc, eq, or, inArray } from "drizzle-orm";
import { ArrowLeft, CarFront, ClipboardList, FolderOpen, ShieldAlert } from "lucide-react";
import { db } from "@/lib/db";
import { disciplineRecords, employeeRequests, employees, operationParticipants, operations, ranks, user, vehicles } from "@/lib/db/schema";
import { can, canActOnRank, requirePageViewer } from "@/lib/server/viewer";
import { listRanks } from "@/lib/server/employees";
import { DISCIPLINE_STATUS, DISCIPLINE_TYPES, EMPLOYEE_STATUS, OPERATION_STATUS, REQUEST_STATUS, REQUEST_TYPES, VEHICLE_STATUS, label } from "@/lib/constants";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { Avatar, Badge, EmptyState, InfoItem, NoAccess, Panel, SectionHeading } from "@/components/fleeca/ui";
import { ProfileActions } from "./profile-actions";

export const metadata: Metadata = { title: "Ficha de empleado" };

export default async function EmployeeProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const viewer = await requirePageViewer();
  const isSelf = viewer.employee?.id === id;
  if (!isSelf && !can(viewer, "personal.ver")) return <NoAccess />;

  const [emp] = await db
    .select({
      e: employees,
      rankName: ranks.name,
      rankPosition: ranks.position,
      accountUsername: user.username,
      accountStatus: user.accountStatus,
    })
    .from(employees)
    .innerJoin(ranks, eq(ranks.id, employees.rankId))
    .leftJoin(user, eq(user.id, employees.userId))
    .where(eq(employees.id, id))
    .limit(1);
  if (!emp) notFound();
  const e = emp.e;

  const seeRequests = isSelf || can(viewer, "solicitudes.revisar");
  const seeDiscipline = isSelf || can(viewer, "disciplina.ver");
  const manageable = canActOnRank(viewer, emp.rankPosition) && !isSelf;

  const participantOps = db.select({ id: operationParticipants.operationId }).from(operationParticipants).where(eq(operationParticipants.employeeId, id));
  const [requests, discipline, ops, assignedVehicles, rankList] = await Promise.all([
    seeRequests ? db.select().from(employeeRequests).where(eq(employeeRequests.employeeId, id)).orderBy(desc(employeeRequests.createdAt)).limit(20) : Promise.resolve([]),
    seeDiscipline ? db.select().from(disciplineRecords).where(eq(disciplineRecords.employeeId, id)).orderBy(desc(disciplineRecords.incidentDate)) : Promise.resolve([]),
    can(viewer, "operaciones.ver") || isSelf
      ? db.select().from(operations).where(or(eq(operations.responsibleId, id), inArray(operations.id, participantOps))).orderBy(desc(operations.scheduledAt)).limit(10)
      : Promise.resolve([]),
    db.select().from(vehicles).where(eq(vehicles.assignedEmployeeId, id)),
    listRanks(),
  ]);

  return (
    <div className="space-y-5">
      <Link href={can(viewer, "personal.ver") ? "/personal" : "/"} className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500 hover:text-[#087c45]">
        <ArrowLeft size={14} /> Volver
      </Link>

      <Panel className="overflow-hidden">
        <div className="h-24 bg-gradient-to-r from-[#075c35] to-[#0d8b50]" />
        <div className="flex flex-wrap items-end justify-between gap-4 px-6 pb-6">
          <div className="-mt-12 flex items-end gap-4">
            <div className="rounded-full border-4 border-white dark:border-[#17231b]">
              <Avatar name={e.fullName} fileId={e.photoFileId} size={96} />
            </div>
            <div className="pb-1">
              <h1 className="text-xl font-bold tracking-tight">{e.fullName}</h1>
              <p className="text-xs text-gray-500">
                @{e.discordUsername} · {emp.rankName}
              </p>
              <div className="mt-2 flex gap-2">
                <Badge status={e.status}>{label(EMPLOYEE_STATUS, e.status)}</Badge>
                {e.statusRequestId && <Badge tone="gray">Por solicitud aprobada</Badge>}
              </div>
            </div>
          </div>
          <ProfileActions
            employee={{ id: e.id, fullName: e.fullName, discordUsername: e.discordUsername, rankId: e.rankId, rankName: emp.rankName, status: e.status, joinedAt: e.joinedAt, badgeNumber: e.badgeNumber ?? "", phone: e.phone ?? "", notes: e.notes ?? "", hasPhoto: !!e.photoFileId }}
            ranks={rankList}
            assignableRankIds={rankList.filter((r) => canActOnRank(viewer, r.position)).map((r) => r.id)}
            perms={{
              edit: manageable && can(viewer, "personal.editar"),
              rank: manageable && can(viewer, "personal.rangos"),
              status: manageable && can(viewer, "personal.estados"),
              remove: manageable && can(viewer, "personal.eliminar"),
              photo: isSelf || (manageable && can(viewer, "personal.editar")),
              template: can(viewer, "rrhh.gestionar") || can(viewer, "personal.crear"),
            }}
          />
        </div>
      </Panel>

      <div className="grid gap-5 xl:grid-cols-[1fr_1.3fr]">
        <Panel className="p-5">
          <SectionHeading title="Información" />
          <div className="grid grid-cols-2 gap-3">
            <InfoItem label="Nombre">{e.fullName}</InfoItem>
            <InfoItem label="Usuario de Discord">@{e.discordUsername}</InfoItem>
            <InfoItem label="Rango">{emp.rankName}</InfoItem>
            <InfoItem label="Estado">{label(EMPLOYEE_STATUS, e.status)}</InfoItem>
            <InfoItem label="Fecha de ingreso">{fmtDate(e.joinedAt)}</InfoItem>
            <InfoItem label="Placa / identificador">{e.badgeNumber || "—"}</InfoItem>
            <InfoItem label="Teléfono IC">{e.phone || "—"}</InfoItem>
            <InfoItem label="Cuenta vinculada">
              {emp.accountUsername ? (
                <span>
                  @{emp.accountUsername} <Badge status={emp.accountStatus ?? undefined}>{emp.accountStatus}</Badge>
                </span>
              ) : (
                "Sin cuenta vinculada"
              )}
            </InfoItem>
          </div>
          {e.notes && (
            <div className="mt-3 rounded-xl bg-[#f8faf8] p-3 dark:bg-[#202e24]">
              <p className="text-[10px] text-gray-500">Información adicional</p>
              <p className="mt-1 whitespace-pre-line text-xs leading-5">{e.notes}</p>
            </div>
          )}
          {assignedVehicles.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-xs font-semibold">Vehículos asignados</p>
              {assignedVehicles.map((v) => (
                <div key={v.id} className="flex items-center gap-2 rounded-xl border border-[#edf0ee] p-2.5 text-xs dark:border-[#35473a]">
                  <CarFront size={15} className="text-[#087c45]" /> {v.model} · {v.plate} <span className="ml-auto"><Badge status={v.status}>{label(VEHICLE_STATUS, v.status)}</Badge></span>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <div className="space-y-5">
          {seeRequests && (
            <Panel className="p-5">
              <SectionHeading title="Solicitudes" description="Ausencias y bajas de actividad." action={isSelf ? <Link className="text-xs font-semibold text-[#087c45]" href="/recursos">Nueva solicitud</Link> : undefined} />
              {requests.length === 0 ? (
                <EmptyState icon={FolderOpen} title="Sin solicitudes" />
              ) : (
                <div className="space-y-2">
                  {requests.map((r) => (
                    <Link key={r.id} href={`/recursos?solicitud=${r.id}${isSelf ? "" : "&vista=revision"}`} className="flex items-center gap-3 rounded-xl bg-[#f8faf8] p-3 hover:bg-[#eef5f0] dark:bg-[#202e24]">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold">{label(REQUEST_TYPES, r.type)} · {r.reason}</p>
                        <p className="text-[10px] text-gray-500">{fmtDate(r.startDate)}{r.endDate ? ` → ${fmtDate(r.endDate)}` : " · sin fecha de fin"}</p>
                      </div>
                      <Badge status={r.status}>{label(REQUEST_STATUS, r.status)}</Badge>
                    </Link>
                  ))}
                </div>
              )}
            </Panel>
          )}
          {seeDiscipline && (
            <Panel className="p-5">
              <SectionHeading title="Historial disciplinario" description="Antecedentes internos registrados." />
              {discipline.length === 0 ? (
                <EmptyState icon={ShieldAlert} title="Sin registros disciplinarios" />
              ) : (
                <ol className="relative space-y-4 border-l border-[#e3eae5] pl-5 dark:border-[#35473a]">
                  {discipline.map((d) => (
                    <li key={d.id}>
                      <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full border-2 border-white bg-[#087c45] dark:border-[#17231b]" />
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs font-bold">{d.title}</p>
                        <Badge status={d.type}>{label(DISCIPLINE_TYPES, d.type)}</Badge>
                        <Badge status={d.status}>{label(DISCIPLINE_STATUS, d.status)}</Badge>
                      </div>
                      <p className="mt-1 text-xs leading-5 text-gray-600 dark:text-gray-300">{d.description}</p>
                      {d.measure && <p className="mt-1 text-[11px] text-gray-500">Medida: {d.measure}</p>}
                      <p className="mt-1 text-[10px] text-gray-400">{fmtDate(d.incidentDate)} · Responsable: {d.responsibleName}</p>
                    </li>
                  ))}
                </ol>
              )}
            </Panel>
          )}
          {ops.length > 0 && (
            <Panel className="p-5">
              <SectionHeading title="Operaciones" description="Como responsable o participante." />
              <div className="space-y-2">
                {ops.map((o) => (
                  <div key={o.id} className="flex items-center gap-3 rounded-xl bg-[#f8faf8] p-3 dark:bg-[#202e24]">
                    <ClipboardList size={15} className="text-[#087c45]" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold">{o.title}</p>
                      <p className="text-[10px] text-gray-500">{o.type} · {fmtDateTime(o.scheduledAt)}</p>
                    </div>
                    <Badge status={o.status}>{label(OPERATION_STATUS, o.status)}</Badge>
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
