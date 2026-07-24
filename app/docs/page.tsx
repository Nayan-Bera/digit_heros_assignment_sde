"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import "swagger-ui-react/swagger-ui.css";
import { Header } from "@/src/components/Header";
import { Footer } from "@/src/components/Footer";

const SwaggerUI = dynamic(() => import("swagger-ui-react"), { ssr: false });

export default function ApiDocsPage() {
  const [spec, setSpec] = useState<object | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/v1/docs")
      .then((res) => res.json())
      .then((data) => setSpec(data))
      .catch((err) => setError("Failed to load OpenAPI spec: " + err.message));
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100 font-sans">
      <Header />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="space-y-2">
          <h1 className="text-3xl font-extrabold text-white tracking-tight">API Documentation</h1>
          <p className="text-slate-400 text-sm">
            Interactive OpenAPI 3.0 specification for Page Pulse URL Audit Service.
          </p>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-2xl border border-slate-800 text-slate-900 overflow-hidden">
          {error ? (
            <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl">
              {error}
            </div>
          ) : spec ? (
            <SwaggerUI spec={spec} />
          ) : (
            <div className="py-12 flex items-center justify-center space-x-3 text-slate-500">
              <div className="w-6 h-6 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
              <span>Loading API specification...</span>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
