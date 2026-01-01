import { getDb, providers, destinations, tenants } from "@/lib/db";
import { desc, eq, count } from "drizzle-orm";
import Link from "next/link";
import { Plus, Users, Check, X } from "lucide-react";

async function getProviderStats() {
  const db = getDb();

  // Get providers grouped by destination
  const stats = await db
    .select({
      destinationId: providers.destinationId,
      destinationName: destinations.name,
      serviceLine: destinations.serviceLine,
      tenantId: destinations.tenantId,
      tenantName: tenants.name,
      providerCount: count(providers.id),
    })
    .from(providers)
    .innerJoin(destinations, eq(providers.destinationId, destinations.id))
    .innerJoin(tenants, eq(destinations.tenantId, tenants.id))
    .groupBy(
      providers.destinationId,
      destinations.name,
      destinations.serviceLine,
      destinations.tenantId,
      tenants.name
    );

  return stats;
}

export default async function ProvidersPage() {
  const stats = await getProviderStats();

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Providers</h1>
          <p className="text-slate-600 mt-1">
            Manage healthcare providers for appointment-based destinations
          </p>
        </div>
        <Link
          href="/providers/new"
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Add Provider
        </Link>
      </div>

      <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <p className="text-sm text-blue-800">
          <strong>Note:</strong> Providers are shown only for destinations with{" "}
          <code className="bg-blue-100 px-1 rounded">requires_provider_selection = true</code>{" "}
          (PCP, Specialty, Behavioral Health). UC/ER/Access Center destinations show facility info only.
        </p>
      </div>

      {stats.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-12 text-center">
          <Users className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-slate-900 mb-2">
            No providers yet
          </h3>
          <p className="text-slate-500 mb-4">
            Add providers to appointment-based destinations.
          </p>
          <Link
            href="/providers/new"
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-5 h-5" />
            Add Provider
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Destination
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Service Line
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Tenant
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Providers
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {stats.map((stat) => (
                <tr key={stat.destinationId} className="hover:bg-slate-50">
                  <td className="px-6 py-4">
                    <div className="font-medium text-slate-900">
                      {stat.destinationName}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-flex px-2 py-1 text-xs font-medium bg-purple-100 text-purple-700 rounded-full">
                      {stat.serviceLine}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-600">
                    {stat.tenantName}
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-2xl font-semibold text-slate-900">
                      {stat.providerCount}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <Link
                      href={`/providers?destination=${stat.destinationId}`}
                      className="text-blue-600 hover:text-blue-800 font-medium text-sm"
                    >
                      View Providers
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

