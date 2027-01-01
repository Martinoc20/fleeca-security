import { Suspense, type ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { AppShell } from "@/views/components/fleeca/app-shell";
import { PageSkeleton } from "@/views/components/fleeca/ui";
import { requirePageViewer } from "@/controllers/base/session";
import { syncEmployeeStatuses } from "@/models/employee.model";

export default function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ children }: { children: ReactNode }) {
  const viewer = await requirePageViewer();
  await syncEmployeeStatuses();
  return (
    <AppShell
      viewer={{
        name: viewer.name,
        username: viewer.username,
        rankName: viewer.employee?.rankName ?? null,
        rankPosition: viewer.employee?.rankPosition ?? null,
        employeeId: viewer.employee?.id ?? null,
        photoFileId: viewer.employee?.photoFileId ?? null,
        isSuperAdmin: viewer.isSuperAdmin,
        permissions: viewer.permissions,
      }}
    >
      {children}
    </AppShell>
  );
}

function ShellFallback() {
  return (
    <div className="min-h-screen bg-[#f6f9f7] dark:bg-[#101a14]">
      <aside className="fixed inset-y-0 left-0 hidden w-[258px] border-r border-[#e7eee9] bg-white dark:border-[#29382e] dark:bg-[#17231b] lg:block">
        <div className="flex h-[82px] items-center gap-3 border-b border-[#edf0ee] px-6 dark:border-[#29382e]">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#087c45] text-white">
            <ShieldCheck size={25} />
          </div>
          <div>
            <p className="text-[18px] font-extrabold tracking-[0.12em] text-[#087c45]">FLEECA</p>
            <p className="text-[10px] font-semibold tracking-[0.24em] text-gray-500">SECURITY</p>
          </div>
        </div>
      </aside>
      <div className="p-4 md:p-8 lg:pl-[290px]">
        <PageSkeleton />
      </div>
    </div>
  );
}
