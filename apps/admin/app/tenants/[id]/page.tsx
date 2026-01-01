import { getDb, tenants, tenantModules, destinations } from "@/lib/db";
import { eq, count } from "drizzle-orm";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import TenantEditForm from "./TenantEditForm";

async function getTenant(id: string) {
  const db = getDb();

  const tenant = await db.select().from(tenants).where(eq(tenants.id, id)).limit(1);
  if (!tenant[0]) return null;

  const [moduleCount, destinationCount] = await Promise.all([
    db
      .select({ count: count() })
      .from(tenantModules)
      .where(eq(tenantModules.tenantId, id)),
    db
      .select({ count: count() })
      .from(destinations)
      .where(eq(destinations.tenantId, id)),
  ]);

  return {
    ...tenant[0],
    moduleCount: moduleCount[0]?.count ?? 0,
    destinationCount: destinationCount[0]?.count ?? 0,
  };
}

export default async function TenantDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tenant = await getTenant(id);

  if (!tenant) {
    notFound();
  }

  return (
    <div>
      <div className="mb-8">
        <Link
          href="/tenants"
          className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Tenants
        </Link>
        <h1 className="text-3xl font-bold text-slate-900">{tenant.name}</h1>
        <p className="text-slate-600 mt-1">
          <code className="bg-slate-100 px-2 py-0.5 rounded">{tenant.slug}</code>
          .openscope.com
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Edit Form */}
        <div className="lg:col-span-2">
          <TenantEditForm tenant={tenant} />
        </div>

        {/* Stats Sidebar */}
        <div className="space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            <h3 className="text-sm font-medium text-slate-500 mb-4">
              Tenant Stats
            </h3>
            <dl className="space-y-4">
              <div>
                <dt className="text-sm text-slate-500">Modules Enabled</dt>
                <dd className="text-2xl font-semibold text-slate-900">
                  {tenant.moduleCount}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-slate-500">Destinations</dt>
                <dd className="text-2xl font-semibold text-slate-900">
                  {tenant.destinationCount}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-slate-500">Created</dt>
                <dd className="text-sm text-slate-900">
                  {new Date(tenant.createdAt).toLocaleString()}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-slate-500">Last Updated</dt>
                <dd className="text-sm text-slate-900">
                  {new Date(tenant.updatedAt).toLocaleString()}
                </dd>
              </div>
            </dl>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            <h3 className="text-sm font-medium text-slate-500 mb-4">
              Quick Links
            </h3>
            <div className="space-y-2">
              <Link
                href={`/destinations?tenant=${tenant.id}`}
                className="block text-blue-600 hover:text-blue-800 text-sm"
              >
                View Destinations →
              </Link>
              <Link
                href={`/modules?tenant=${tenant.id}`}
                className="block text-blue-600 hover:text-blue-800 text-sm"
              >
                Manage Modules →
              </Link>
              <Link
                href={`/simulation?tenant=${tenant.id}`}
                className="block text-blue-600 hover:text-blue-800 text-sm"
              >
                Test Routing →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

