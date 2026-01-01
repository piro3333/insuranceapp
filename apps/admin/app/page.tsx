import { getDb, tenants, destinations, bucketRules } from "@/lib/db";
import { count } from "drizzle-orm";
import Link from "next/link";
import { Building2, MapPin, GitBranch, ArrowRight } from "lucide-react";

async function getStats() {
  const db = getDb();

  const [tenantCount, destinationCount, bucketRuleCount] = await Promise.all([
    db.select({ count: count() }).from(tenants),
    db.select({ count: count() }).from(destinations),
    db.select({ count: count() }).from(bucketRules),
  ]);

  return {
    tenants: tenantCount[0]?.count ?? 0,
    destinations: destinationCount[0]?.count ?? 0,
    bucketRules: bucketRuleCount[0]?.count ?? 0,
  };
}

export default async function DashboardPage() {
  const stats = await getStats();

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900">Dashboard</h1>
        <p className="text-slate-600 mt-1">
          Overview of your routing configuration
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <StatCard
          title="Tenants"
          value={stats.tenants}
          icon={Building2}
          href="/tenants"
        />
        <StatCard
          title="Destinations"
          value={stats.destinations}
          icon={MapPin}
          href="/destinations"
        />
        <StatCard
          title="Bucket Rules"
          value={stats.bucketRules}
          icon={GitBranch}
          href="/bucket-routing"
        />
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-4">
          Quick Actions
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <QuickAction
            title="Create New Tenant"
            description="Add a new health system to the platform"
            href="/tenants/new"
          />
          <QuickAction
            title="Simulate Routing"
            description="Test routing configuration with different inputs"
            href="/simulation"
          />
          <QuickAction
            title="Configure ZIP Coverage"
            description="Set up destination availability by ZIP code"
            href="/zip-coverage"
          />
          <QuickAction
            title="View Audit Log"
            description="Review recent configuration changes"
            href="/audit"
          />
        </div>
      </div>
    </div>
  );
}

function StatCard({
  title,
  value,
  icon: Icon,
  href,
}: {
  title: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-shadow"
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-slate-600">{title}</p>
          <p className="text-3xl font-bold text-slate-900 mt-1">{value}</p>
        </div>
        <div className="w-12 h-12 bg-blue-50 rounded-lg flex items-center justify-center">
          <Icon className="w-6 h-6 text-blue-600" />
        </div>
      </div>
    </Link>
  );
}

function QuickAction({
  title,
  description,
  href,
}: {
  title: string;
  description: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center justify-between p-4 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 transition-colors group"
    >
      <div>
        <p className="font-medium text-slate-900">{title}</p>
        <p className="text-sm text-slate-500">{description}</p>
      </div>
      <ArrowRight className="w-5 h-5 text-slate-400 group-hover:text-blue-600 transition-colors" />
    </Link>
  );
}

