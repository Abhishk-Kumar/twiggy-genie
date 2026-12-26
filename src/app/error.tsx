"use client";

import { useEffect, useState } from "react";

export interface ErrorInfo {
  statusCode: number;
  message: string;
}

export default function Error({ error }: { error: ErrorInfo }) {
  const [didCatch, setDidCatch] = useState(false);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => {
    setDidCatch(true);
  }, []);

  if (!didCatch) return null;

  return (
    <html lang="en">
      <body className="min-h-screen flex items-center justify-center bg-zinc-50 py-12 px-4 sm:px-6">
        <div className="max-w-lg w-full text-center">
          <h2 className="mb-4 text-2xl font-bold text-zinc-900 dark:text-zinc-100">
            {error.statusCode || 500}
          </h2>
          <p className="mb-6 text-zinc-600 dark:text-zinc-400">
            An error occurred while processing your request.
          </p>
          <button
            onClick={() => window.history.back()}
            className="inline-block px-4 py-2 bg-zinc-900 text-zinc-100 rounded-md hover:bg-zinc-800">
            Go Back
          </button>
        </div>
      </body>
    </html>
  );

  return (
    <html lang="en">
      <body className="min-h-screen flex items-center justify-center bg-zinc-50 py-12 px-4 sm:px-6">
        <div className="max-w-lg w-full text-center">
          <h2 className="mb-4 text-2xl font-bold text-zinc-900 dark:text-zinc-100">
            {error.statusCode || 500}
          </h2>
          <p className="mb-6 text-zinc-600 dark:text-zinc-400">
            An error occurred while processing your request.
          </p>
          <button
            onClick={() => window.history.back()}
            className="inline-flex items-center rounded-md border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-600 shadow-sm hover:bg-zinc-50 dark:border-zinc-600 dark:text-zinc-400 dark:hover:bg-zinc-900"
          >
            Go Back
          </button>
        </div>
      </body>
    </html>
  );
}