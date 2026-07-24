"use client";

import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { auditInputSchema, AuditInput } from "@/src/validators/audit.validator";
import { AuditData, AuditApiResponse } from "@/src/types/audit";
import { Header } from "@/src/components/Header";
import { Footer } from "@/src/components/Footer";
import { AuditResultCard } from "@/src/components/AuditResultCard";
import {
  Search,
  Loader2,
  AlertTriangle,
  Zap,
  Sparkles,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

export default function HomePage() {
  const [loading, setLoading] = useState(false);
  const [auditResult, setAuditResult] = useState<{
    data: AuditData;
    requestId: string;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<{
    code: string;
    message: string;
  } | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<AuditInput>({
    resolver: zodResolver(auditInputSchema),
    defaultValues: {
      url: "https://example.com",
    },
  });

  const onSubmit = async (formData: AuditInput) => {
    setLoading(true);
    setErrorMessage(null);
    setAuditResult(null);

    try {
      const response = await fetch("/api/v1/audit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ url: formData.url }),
      });

      const resData: AuditApiResponse = await response.json();

      if (resData.success) {
        setAuditResult({
          data: resData.data,
          requestId: resData.requestId,
        });
      } else {
        setErrorMessage({
          code: resData.error.code,
          message: resData.error.message,
        });
      }
    } catch {
      setErrorMessage({
        code: "NETWORK_ERROR",
        message:
          "Unable to connect to Page Pulse server. Please check your network connection.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleQuickPreset = (presetUrl: string) => {
    setValue("url", presetUrl, { shouldValidate: true });
    handleSubmit(onSubmit)();
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100 font-sans antialiased bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black">
      <Header />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        {/* Hero Section */}
        <section className="text-center space-y-4 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-xs font-semibold uppercase tracking-wider shadow-inner">
            <Sparkles className="w-3.5 h-3.5" />
            Production URL Audit Service
          </div>

          <h1 className="text-4xl sm:text-6xl font-black text-transparent bg-clip-text bg-gradient-to-r from-white via-slate-200 to-cyan-400 tracking-tight">
            Page Pulse
          </h1>

          <p className="text-slate-400 text-base sm:text-lg max-w-2xl mx-auto leading-relaxed">
            Instantly audit any webpage URL. Measure response time, HTTP status, content length, HTML title, content type, and Redis cache performance in real-time.
          </p>
        </section>

        {/* Audit Form Card */}
        <div className="bg-slate-900/80 backdrop-blur-2xl border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-cyan-950/30 space-y-6">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="flex flex-col sm:flex-row items-stretch gap-3">
              <div className="relative flex-1">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-500">
                  <Search className="w-5 h-5" />
                </div>
                <input
                  type="url"
                  placeholder="Enter URL (e.g., https://example.com)"
                  disabled={loading}
                  {...register("url")}
                  className={`w-full pl-11 pr-4 py-4 rounded-2xl bg-slate-950 border ${
                    errors.url
                      ? "border-rose-500 focus:ring-rose-500/30"
                      : "border-slate-800 focus:border-cyan-500 focus:ring-cyan-500/20"
                  } text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-4 text-sm sm:text-base transition-all disabled:opacity-50`}
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="px-8 py-4 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-sm sm:text-base shadow-lg shadow-cyan-500/25 hover:shadow-cyan-500/40 active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-2 shrink-0 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Auditing...</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-5 h-5 fill-current" />
                    <span>Audit Webpage</span>
                  </>
                )}
              </button>
            </div>

            {/* Validation Error */}
            {errors.url && (
              <p className="text-rose-400 text-xs sm:text-sm font-medium flex items-center gap-1.5 pt-1 pl-1">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                {errors.url.message}
              </p>
            )}
          </form>

          {/* Preset Chips */}
          <div className="pt-2 border-t border-slate-800/60 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500 font-medium mr-1">Quick Presets:</span>
            {[
              "https://example.com",
              "https://github.com",
              "https://nextjs.org",
              "https://digitalheroesco.com",
            ].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handleQuickPreset(preset)}
                disabled={loading}
                className="px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 text-slate-300 hover:text-cyan-300 border border-slate-800 hover:border-cyan-800 transition-colors disabled:opacity-50"
              >
                {preset.replace("https://", "")}
              </button>
            ))}
          </div>
        </div>

        {/* Loading Indicator Animation */}
        {loading && (
          <div className="w-full bg-slate-900/40 border border-cyan-500/20 rounded-2xl p-8 text-center space-y-4 animate-pulse">
            <div className="inline-flex p-3 rounded-full bg-cyan-500/10 text-cyan-400">
              <RefreshCw className="w-8 h-8 animate-spin" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-semibold text-slate-200">Analyzing Target Webpage</h3>
              <p className="text-slate-400 text-xs sm:text-sm">
                Fetching headers, measuring response latency, extracting HTML title, and checking Redis cache...
              </p>
            </div>
          </div>
        )}

        {/* Error Alert Box */}
        {errorMessage && (
          <div className="w-full bg-rose-950/40 border border-rose-800/80 rounded-2xl p-6 flex items-start gap-4 text-rose-200 animate-in fade-in slide-in-from-bottom-2">
            <div className="p-2 rounded-xl bg-rose-900/60 text-rose-400 shrink-0">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-1 flex-1">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-base text-rose-100">Audit Failed</h3>
                <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-rose-900/80 text-rose-300 border border-rose-700/50">
                  {errorMessage.code}
                </span>
              </div>
              <p className="text-sm text-rose-300 leading-relaxed">{errorMessage.message}</p>
            </div>
          </div>
        )}

        {/* Audit Result Display */}
        {auditResult && (
          <AuditResultCard
            data={auditResult.data}
            requestId={auditResult.requestId}
          />
        )}

        {/* Feature Highlights Grid */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6">
          <div className="p-5 rounded-2xl bg-slate-900/40 border border-slate-800 space-y-2">
            <div className="text-cyan-400 font-semibold text-sm flex items-center gap-2">
              <Zap className="w-4 h-4" /> Redis Cache Accelerated
            </div>
            <p className="text-slate-400 text-xs leading-relaxed">
              Subsequent audits for the same URL within TTL (default 300s) are served directly from Redis memory with zero latency.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-900/40 border border-slate-800 space-y-2">
            <div className="text-indigo-400 font-semibold text-sm flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" /> Rate Limited & Queued
            </div>
            <p className="text-slate-400 text-xs leading-relaxed">
              Built-in p-limit concurrency queue (max 20) and Redis-backed rate limiting (100 req/hr) protect backend resources.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-900/40 border border-slate-800 space-y-2">
            <div className="text-purple-400 font-semibold text-sm flex items-center gap-2">
              <Sparkles className="w-4 h-4" /> Structured Observability
            </div>
            <p className="text-slate-400 text-xs leading-relaxed">
              Pino structured logging tracks every request lifecycle with unique UUID request identifiers.
            </p>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
