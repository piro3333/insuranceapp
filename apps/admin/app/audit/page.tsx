import { getDb, auditEvents, tenants } from "@/lib/db";
import { desc, eq } from "drizzle-orm";
import { ScrollText, Clock } from "lucide-react";

async function getAuditEvents(limit = 100) {
  const db = getDb();

  const events = await db
    .select({
      event: auditEvents,
      tenant: {
        id: tenants.id,
        name: tenants.name,
        slug: tenants.slug,
      },
    })
    .from(auditEvents)
    .leftJoin(tenants, eq(auditEvents.tenantId, tenants.id))
    .orderBy(desc(auditEvents.createdAt))
    .limit(limit);

  return events;
}

export default async function AuditPage() {
  const events = await getAuditEvents();

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900">Audit Log</h1>
        <p className="text-slate-600 mt-1">
          Configuration change history for compliance
        </p>
      </div>

      {events.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-12 text-center">
          <ScrollText className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-slate-900 mb-2">
            No audit events yet
          </h3>
          <p className="text-slate-500">
            Configuration changes will appear here.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                    Timestamp
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                    Event
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                    Tenant
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                    Actor
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                    Details
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {events.map(({ event, tenant }) => (
                  <tr key={event.id} className="hover:bg-slate-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2 text-sm text-slate-600">
                        <Clock className="w-4 h-4" />
                        {new Date(event.createdAt).toLocaleString()}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <ActionBadge action={event.action} />
                        <span className="text-sm text-slate-900">
                          {event.entityType}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {tenant ? (
                        <span className="text-sm text-slate-600">
                          {tenant.name}
                        </span>
                      ) : (
                        <span className="text-sm text-slate-400">System</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm">
                        <p className="text-slate-900">{event.actorEmail}</p>
                        <p className="text-slate-500">{event.actorType}</p>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <button
                        className="text-sm text-blue-600 hover:text-blue-800"
                        onClick={() => {
                          // In a full implementation, this would open a modal
                        }}
                      >
                        View changes
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="mt-6 p-4 bg-slate-50 border border-slate-200 rounded-lg">
        <p className="text-sm text-slate-600">
          <strong>Note:</strong> Audit logs are immutable and retained according
          to your data retention policy. No PHI or user content is logged.
        </p>
      </div>
    </div>
  );
}

function ActionBadge({ action }: { action: string }) {
  const colors: Record<string, string> = {
    create: "bg-green-100 text-green-700",
    update: "bg-blue-100 text-blue-700",
    delete: "bg-red-100 text-red-700",
    enable: "bg-emerald-100 text-emerald-700",
    disable: "bg-amber-100 text-amber-700",
  };

  return (
    <span
      className={`inline-flex px-2 py-0.5 text-xs font-medium rounded ${
        colors[action] ?? "bg-slate-100 text-slate-700"
      }`}
    >
      {action}
    </span>
  );
}

