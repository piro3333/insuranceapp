import { getDb, destinations, tenants } from "@/lib/db";
import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { Plus, MapPin, Check, X, Users } from "lucide-react";
import { SERVICE_LINE_LABELS, type ServiceLine } from "@openscope/taxonomy";

async function getDestinations() {
  const db = getDb();

  const result = await db
    .select({
      destination: destinations,
      tenant: {
        id: tenants.id,
        name: tenants.name,
        slug: tenants.slug,
      },
    })
    .from(destinations)
    .leftJoin(tenants, eq(destinations.tenantId, tenants.id))
    .orderBy(desc(destinations.createdAt));

  return result;
}

export default async function DestinationsPage() {
  const destinationList = await getDestinations();

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Destinations</h1>
          <p className="text-slate-600 mt-1">
            Partner care locations for routing
          </p>
        </div>
        <Link
          href="/destinations/new"
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Add Destination
        </Link>
      </div>

      {destinationList.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-12 text-center">
          <MapPin className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-slate-900 mb-2">
            No destinations yet
          </h3>
          <p className="text-slate-500 mb-4">
            Add partner care locations for routing.
          </p>
          <Link
            href="/destinations/new"
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-5 h-5" />
            Add Destination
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
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Type
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {destinationList.map(({ destination, tenant }) => (
                <tr key={destination.id} className="hover:bg-slate-50">
                  <td className="px-6 py-4">
                    <div className="font-medium text-slate-900">
                      {destination.name}
                    </div>
                    {destination.city && destination.state && (
                      <div className="text-sm text-slate-500">
                        {destination.city}, {destination.state}
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-flex px-2 py-1 text-xs font-medium bg-blue-100 text-blue-700 rounded-full">
                      {SERVICE_LINE_LABELS[destination.serviceLine as ServiceLine] ??
                        destination.serviceLine}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    {tenant ? (
                      <Link
                        href={`/tenants/${tenant.id}`}
                        className="text-blue-600 hover:text-blue-800"
                      >
                        {tenant.name}
                      </Link>
                    ) : (
                      <span className="text-slate-400">Unknown</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    {destination.isActive ? (
                      <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-green-100 text-green-700 rounded-full">
                        <Check className="w-3 h-3" />
                        Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-slate-100 text-slate-600 rounded-full">
                        <X className="w-3 h-3" />
                        Inactive
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    {destination.requiresProviderSelection ? (
                      <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-purple-100 text-purple-700 rounded-full">
                        <Users className="w-3 h-3" />
                        Provider Select
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-slate-100 text-slate-600 rounded-full">
                        Facility Only
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <Link
                      href={`/destinations/${destination.id}`}
                      className="text-blue-600 hover:text-blue-800 font-medium text-sm"
                    >
                      Edit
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

