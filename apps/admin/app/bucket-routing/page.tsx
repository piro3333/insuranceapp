import { getDb, bucketRules, tenants } from "@/lib/db";
import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { Plus, GitBranch, Check, X } from "lucide-react";
import { BUCKET_LABELS, type SymptomBucket } from "@openscope/taxonomy";

async function getBucketRules() {
  const db = getDb();

  const result = await db
    .select({
      rule: bucketRules,
      tenant: {
        id: tenants.id,
        name: tenants.name,
        slug: tenants.slug,
      },
    })
    .from(bucketRules)
    .leftJoin(tenants, eq(bucketRules.tenantId, tenants.id))
    .orderBy(desc(bucketRules.createdAt));

  return result;
}

export default async function BucketRoutingPage() {
  const rules = await getBucketRules();

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Bucket Routing</h1>
          <p className="text-slate-600 mt-1">
            Configure routing preferences per symptom bucket
          </p>
        </div>
        <Link
          href="/bucket-routing/new"
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Add Rule
        </Link>
      </div>

      {rules.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-12 text-center">
          <GitBranch className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-slate-900 mb-2">
            No bucket rules configured
          </h3>
          <p className="text-slate-500 mb-4">
            Add rules to customize routing per symptom bucket.
          </p>
          <Link
            href="/bucket-routing/new"
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-5 h-5" />
            Add Rule
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Bucket
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Preferred Service Lines
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Tenant
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Priority
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {rules.map(({ rule, tenant }) => (
                <tr key={rule.id} className="hover:bg-slate-50">
                  <td className="px-6 py-4">
                    <div className="font-medium text-slate-900">
                      {BUCKET_LABELS[rule.bucket as SymptomBucket] ?? rule.bucket}
                    </div>
                    <code className="text-xs text-slate-500">{rule.bucket}</code>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap gap-1">
                      {((rule.preferredServiceLines as string[]) ?? []).map(
                        (sl, i) => (
                          <span
                            key={i}
                            className="inline-flex px-2 py-0.5 text-xs bg-slate-100 text-slate-600 rounded"
                          >
                            {sl}
                          </span>
                        )
                      )}
                    </div>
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
                    <span className="text-sm text-slate-600">{rule.priority}</span>
                  </td>
                  <td className="px-6 py-4">
                    {rule.isActive ? (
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
                  <td className="px-6 py-4 text-right">
                    <Link
                      href={`/bucket-routing/${rule.id}`}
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

