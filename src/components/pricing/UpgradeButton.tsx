"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

function getSubpathPrefix() {
  if (typeof window === "undefined") return "";
  return window.location.pathname.startsWith("/yantra") ? "/yantra" : "";
}

export function UpgradeButton() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleUpgrade() {
    setLoading(true);
    setError(null);
    try {
      const basePath = getSubpathPrefix();
      const res = await fetch(`${basePath}/api/checkout/razorpay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ basePath }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error ?? "Unable to start checkout. Please try again.");
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full space-y-2">
      <Button type="button" size="lg" className="w-full" onClick={handleUpgrade} disabled={loading}>
        {loading ? "Redirecting to Razorpay..." : "Get Started for ₹1/month"}
      </Button>
      {error ? (
        <p className="text-center text-xs text-light-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
