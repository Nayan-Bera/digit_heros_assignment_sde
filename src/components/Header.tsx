import React from "react";
import Link from "next/link";
import { Activity, FileText, ShieldCheck } from "lucide-react";

export const Header: React.FC = () => {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-800 bg-slate-950/80 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="p-2 rounded-xl bg-gradient-to-tr from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/20 group-hover:scale-105 transition-transform duration-200">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <span className="text-lg font-bold text-white tracking-tight">Page Pulse</span>
            <span className="hidden sm:inline-block ml-2 text-xs font-medium px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-400 border border-cyan-800/50">
              v1.0 API
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-4">
          <Link
            href="/docs"
            className="flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-cyan-400 px-3 py-1.5 rounded-lg border border-slate-800 hover:border-cyan-800 bg-slate-900/50 transition-colors"
          >
            <FileText className="w-3.5 h-3.5" />
            API Docs
          </Link>
          <a
            href="/api/v1/health"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-emerald-400 px-3 py-1.5 rounded-lg border border-slate-800 hover:border-emerald-800 bg-slate-900/50 transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Health Status
          </a>
        </div>
      </div>
    </header>
  );
};
