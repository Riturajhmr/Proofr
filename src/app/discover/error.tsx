"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function DiscoverError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error("Discover page failed to load.", error.digest); }, [error.digest]);
  return <section className="card empty-state" role="alert">
    <h2>Founder matches could not be loaded</h2>
    <p>Check the Supabase directory connection, then try again. Your saved profile was not changed.</p>
    <div style={{ display: "flex", justifyContent: "center", gap: 10 }}><button className="btn" onClick={() => reset()}>Try again</button><Link className="btn" href="/profile">Open My Profile</Link></div>
  </section>;
}
