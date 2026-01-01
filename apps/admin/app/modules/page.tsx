import { getDb, tenants, tenantModules, MODULE_KEYS } from "@/lib/db";
import { eq, desc } from "drizzle-orm";
import { Boxes, Check, X } from "lucide-react";

async function getTenantModules() {
  const db = getDb();

  const allTenants = await db
    .select()
    .from(tenants)
    .where(eq(tenants.isActive, true))
    .orderBy(desc(tenants.createdAt));

  const modules = await db.select().from(tenantModules);

  // Group modules by tenant
  const modulesByTenant = new Map<string, typeof modules>();
  for (const m of modules) {
    const existing = modulesByTenant.get(m.tenantId) ?? [];
    existing.push(m);
    modulesByTenant.set(m.tenantId, existing);
  }

  return allTenants.map((t) => ({
    tenant: t,
    modules: modulesByTenant.get(t.id) ?? [],
  }));
}

export default async function ModulesPage() {
  const tenantModuleData = await getTenantModules();
  const moduleKeys = Object.values(MODULE_KEYS);

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900">Modules</h1>
        <p className="text-slate-600 mt-1">
          Toggle feature modules per tenant
        </p>
      </div>

      {tenantModuleData.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-12 text-center">
          <Boxes className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-slate-900 mb-2">
            No tenants configured
          </h3>
          <p className="text-slate-500">
            Create a tenant first to manage their modules.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Tenant
                </th>
                {moduleKeys.map((key) => (
                  <th
                    key={key}
                    className="px-4 py-3 text-center text-xs font-medium text-slate-500 uppercase tracking-wider"
                  >
                    {key.replace(/_/g, " ")}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {tenantModuleData.map(({ tenant, modules }) => (
                <tr key={tenant.id} className="hover:bg-slate-50">
                  <td className="px-6 py-4">
                    <div className="font-medium text-slate-900">
                      {tenant.name}
                    </div>
                    <code className="text-xs text-slate-500">{tenant.slug}</code>
                  </td>
                  {moduleKeys.map((key) => {
                    const module = modules.find((m) => m.moduleKey === key);
                    const isEnabled = module?.isEnabled ?? false;

                    return (
                      <td key={key} className="px-4 py-4 text-center">
                        <ModuleToggle
                          tenantId={tenant.id}
                          moduleKey={key}
                          isEnabled={isEnabled}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-6 p-4 bg-amber-50 border border-amber-200 rounded-lg">
        <p className="text-sm text-amber-800">
          <strong>Note:</strong> Module toggles are controlled by OpenScope admins.
          Hospitals request modules through their account manager.
        </p>
      </div>
    </div>
  );
}

function ModuleToggle({
  tenantId,
  moduleKey,
  isEnabled,
}: {
  tenantId: string;
  moduleKey: string;
  isEnabled: boolean;
}) {
  // In a full implementation, this would be a client component with toggle logic
  return (
    <button
      className={`inline-flex items-center justify-center w-8 h-8 rounded-full transition-colors ${
        isEnabled
          ? "bg-green-100 text-green-600 hover:bg-green-200"
          : "bg-slate-100 text-slate-400 hover:bg-slate-200"
      }`}
      title={isEnabled ? "Enabled" : "Disabled"}
    >
      {isEnabled ? <Check className="w-4 h-4" /> : <X className="w-4 h-4" />}
    </button>
  );
}

