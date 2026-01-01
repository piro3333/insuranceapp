import { getDb, zipCoverage, destinations, tenants } from "@/lib/db";
import { desc, eq, count } from "drizzle-orm";
import Link from "next/link";
import { Plus, Route } from "lucide-react";

async function getZipCoverageStats() {
  const db = getDb();

  // Get count of ZIP coverage entries per tenant
  const stats = await db
    .select({
      tenantId: zipCoverage.tenantId,
      tenantName: tenants.name,
      tenantSlug: tenants.slug,
      zipCount: count(zipCoverage.zip),
    })
    .from(zipCoverage)
    .leftJoin(tenants, eq(zipCoverage.tenantId, tenants.id))
    .groupBy(zipCoverage.tenantId, tenants.name, tenants.slug);

  return stats;
}

export default async function ZipCoveragePage() {
  const stats = await getZipCoverageStats();

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">ZIP Coverage</h1>
          <p className="text-slate-600 mt-1">
            Configure which destinations serve which ZIP codes
          </p>
        </div>
        <Link
          href="/zip-coverage/import"
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Import ZIPs
        </Link>
      </div>

      {stats.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-12 text-center">
          <Route className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-slate-900 mb-2">
            No ZIP coverage configured
          </h3>
          <p className="text-slate-500 mb-4">
            Set up which destinations cover which ZIP codes.
          </p>
          <Link
            href="/zip-coverage/import"
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-5 h-5" />
            Import ZIPs
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Tenant
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                  ZIP Entries
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {stats.map((stat) => (
                <tr key={stat.tenantId} className="hover:bg-slate-50">
                  <td className="px-6 py-4">
                    <div className="font-medium text-slate-900">
                      {stat.tenantName}
                    </div>
                    <code className="text-xs text-slate-500">
                      {stat.tenantSlug}
                    </code>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-2xl font-semibold text-slate-900">
                      {stat.zipCount}
                    </span>
                    <span className="text-sm text-slate-500 ml-1">
                      ZIP-destination mappings
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <Link
                      href={`/zip-coverage/${stat.tenantId}`}
                      className="text-blue-600 hover:text-blue-800 font-medium text-sm"
                    >
                      Manage
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <h4 className="font-medium text-blue-900 mb-2">How ZIP Coverage Works</h4>
        <ul className="text-sm text-blue-800 space-y-1">
          <li>• Each ZIP code can have multiple destinations</li>
          <li>• Routing uses ZIP + bucket rules to find the best match</li>
          <li>• If no ZIP-specific coverage exists, fallback chain is used</li>
        </ul>
      </div>
    </div>
  );
}

