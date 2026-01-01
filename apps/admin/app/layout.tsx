import "./globals.css";
import React from "react";
import Link from "next/link";
import {
  Building2,
  Boxes,
  MapPin,
  Route,
  GitBranch,
  PlayCircle,
  ScrollText,
  Home,
  Users,
  Calendar,
} from "lucide-react";

export const metadata = {
  title: "OpenScope Admin",
  description: "Routing configuration and tenant management",
};

const navItems = [
  { href: "/", label: "Dashboard", icon: Home },
  { href: "/tenants", label: "Tenants", icon: Building2 },
  { href: "/modules", label: "Modules", icon: Boxes },
  { href: "/destinations", label: "Destinations", icon: MapPin },
  { href: "/providers", label: "Providers", icon: Users },
  { href: "/scheduling", label: "Scheduling", icon: Calendar },
  { href: "/zip-coverage", label: "ZIP Coverage", icon: Route },
  { href: "/bucket-routing", label: "Bucket Routing", icon: GitBranch },
  { href: "/simulation", label: "Simulation", icon: PlayCircle },
  { href: "/audit", label: "Audit Log", icon: ScrollText },
];

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50">
        <div className="flex min-h-screen">
          {/* Sidebar */}
          <aside className="w-64 bg-slate-900 text-white flex flex-col">
            <div className="p-6 border-b border-slate-700">
              <h1 className="text-xl font-bold tracking-tight">
                OpenScope Admin
              </h1>
              <p className="text-xs text-slate-400 mt-1">Routing Configuration</p>
            </div>

            <nav className="flex-1 p-4">
              <ul className="space-y-1">
                {navItems.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
                    >
                      <item.icon className="w-5 h-5" />
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="p-4 border-t border-slate-700">
              <p className="text-xs text-slate-500">
                v0.1.0 • HIPAA Ready
              </p>
            </div>
          </aside>

          {/* Main content */}
          <main className="flex-1 overflow-auto">
            <div className="p-8">{children}</div>
          </main>
        </div>
      </body>
    </html>
  );
}

