import React from "react";
import { AuditData } from "@/src/types/audit";
import {
  Globe,
  Clock,
  CheckCircle2,
  AlertCircle,
  Database,
  FileCode,
  HardDrive,
  Hash,
  Copy,
  Check,
  ExternalLink,
} from "lucide-react";

interface AuditResultCardProps {
  data: AuditData;
  requestId: string;
}

export const AuditResultCard: React.FC<AuditResultCardProps> = ({ data, requestId }) => {
  const [copied, setCopied] = React.useState(false);

  const copyRequestId = () => {
    navigator.clipboard.writeText(requestId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Helper for formatting byte size
  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  // Status badge color selection
  const getStatusBadge = (status: number) => {
    if (status >= 200 && status < 300) {
      return (
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          <CheckCircle2 className="w-3.5 h-3.5" />
          {status} OK
        </span>
      );
    }
    if (status >= 300 && status < 400) {
      return (
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
          <AlertCircle className="w-3.5 h-3.5" />
          {status} Redirect
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">
        <AlertCircle className="w-3.5 h-3.5" />
        {status} Error
      </span>
    );
  };

  // Response time badge color
  const getResponseTimeBadge = (ms: number) => {
    let colorClass = "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";
    if (ms > 500 && ms <= 1200) {
      colorClass = "bg-amber-500/10 text-amber-400 border-amber-500/20";
    } else if (ms > 1200) {
      colorClass = "bg-rose-500/10 text-rose-400 border-rose-500/20";
    }

    return (
      <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold border ${colorClass}`}>
        <Clock className="w-3.5 h-3.5" />
        {ms} ms
      </span>
    );
  };

  return (
    <div className="w-full bg-slate-900/90 backdrop-blur-xl border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl shadow-cyan-950/20 space-y-6 transition-all duration-300 animate-in fade-in slide-in-from-bottom-4">
      {/* Header Info */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div className="space-y-1.5 max-w-xl">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-cyan-400 shrink-0" />
            <a
              href={data.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium text-slate-400 hover:text-cyan-300 truncate inline-flex items-center gap-1"
            >
              {data.url}
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight leading-snug">
            {data.title || "No Title Found"}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {getStatusBadge(data.status)}
          {getResponseTimeBadge(data.responseTime)}
          {data.cached ? (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <Database className="w-3.5 h-3.5" />
              Cache HIT
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-slate-800 text-slate-300 border border-slate-700">
              <Database className="w-3.5 h-3.5" />
              Cache MISS
            </span>
          )}
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* HTTP Status */}
        <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">HTTP Status</span>
            <CheckCircle2 className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-lg font-bold text-slate-100">{data.status}</div>
        </div>

        {/* Response Time */}
        <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Response Time</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-lg font-bold text-slate-100">{data.responseTime} ms</div>
        </div>

        {/* Content Length */}
        <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Content Size</span>
            <HardDrive className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="text-lg font-bold text-slate-100">
            {formatBytes(data.contentLength)}
            <span className="text-xs font-normal text-slate-500 ml-1">({data.contentLength.toLocaleString()} B)</span>
          </div>
        </div>

        {/* Content Type */}
        <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Content Type</span>
            <FileCode className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-lg font-bold text-slate-100 truncate" title={data.contentType}>
            {data.contentType}
          </div>
        </div>
      </div>

      {/* Footer Meta */}
      <div className="pt-4 border-t border-slate-800/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <span>Audited at:</span>
          <time className="font-mono text-slate-300">
            {new Date(data.timestamp).toLocaleString()}
          </time>
        </div>

        <div className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
          <Hash className="w-3.5 h-3.5 text-slate-500" />
          <span className="font-mono text-slate-300 truncate max-w-[200px] sm:max-w-[280px]">
            {requestId}
          </span>
          <button
            onClick={copyRequestId}
            className="ml-1 p-1 hover:bg-slate-800 rounded transition-colors text-slate-400 hover:text-white"
            title="Copy Request ID"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
};
