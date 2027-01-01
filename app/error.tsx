"use client";
import { useEffect } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="auth-page">
      <section className="auth-card" role="alert">
        <div className="auth-heading">
          <div className="eyebrow">TEMPORARY PROBLEM</div>
          <h1>This page could not load</h1>
          <p>ScholarMatch could not finish your request. Your saved data is safe. Please try again in a moment.</p>
        </div>
        <div className="inline-actions">
          <button type="button" className="btn btn-primary" onClick={() => retry()}>
            <RefreshCw size={15} /> Try again
          </button>
          <Link href="/" className="btn btn-light">Go to home</Link>
        </div>
      </section>
    </main>
  );
}
