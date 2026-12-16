"use client";

import { useState } from "react";

export default function SentryTestPage() {
  const [error, setError] = useState<Error | null>(null);

  const throwError = () => {
    const testError = new Error("Sentry test error " + Date.now());
    setError(testError);
    throw testError;
  };

  return (
    <div style={{ padding: "2rem", maxWidth: "600px", margin: "0 auto" }}>
      <h1>Sentry Test Page</h1>
      <p>Click the button below to trigger a test error that will be sent to Sentry.</p>
      <button
        onClick={throwError}
        style={{
          padding: "0.75rem 1.5rem",
          backgroundColor: "#dc2626",
          color: "white",
          border: "none",
          borderRadius: "0.375rem",
          cursor: "pointer",
          fontSize: "1rem",
        }}
      >
        Throw Test Error
      </button>
      {error && (
        <div style={{ marginTop: "1rem", padding: "1rem", backgroundColor: "#fef2f2", border: "1px solid #fecaca", borderRadius: "0.375rem" }}>
          <strong>Error thrown:</strong> {error.message}
        </div>
      )}
    </div>
  );
}