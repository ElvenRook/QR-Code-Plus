"use client";

import { useEffect } from "react";

/** Last-resort boundary if the root layout itself fails. Keep it dependency-free. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Application error", error.digest ?? error.message);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#f4f1e9",
          color: "#161713",
          fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
          padding: "24px",
          textAlign: "center",
        }}
      >
        <main style={{ maxWidth: "32rem" }}>
          <h1 style={{ fontSize: "1.75rem", letterSpacing: "-0.02em", margin: 0 }}>
            QR Studio couldn&apos;t load.
          </h1>
          <p style={{ color: "#5f6158", lineHeight: 1.6, marginTop: "12px" }}>
            This is usually temporary. Your QR codes are safe. Reload the page to try again.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: "24px",
              height: "44px",
              padding: "0 20px",
              borderRadius: "12px",
              border: "none",
              background: "#161713",
              color: "#f4f1e9",
              fontSize: "14px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Reload
          </button>
        </main>
      </body>
    </html>
  );
}
