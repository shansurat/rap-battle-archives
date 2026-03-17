"use client";

import { useState } from "react";
import { createCrew } from "./actions";
import CrewForm from "@/components/admin/crew-form";

export default function AddCrewPage() {
  const [error, setError] = useState<string | null>(null);

  async function handleCreateCrew(formData: FormData) {
    setError(null);
    try {
      const result = await createCrew(formData);
      if (typeof result === "string") {
        setError(result);
      }
    } catch (error: unknown) {
      setError(
        error instanceof Error ? error.message : "Unknown error occurred.",
      );
    }
  }

  return (
    <div className="w-full max-w-5xl py-4">
      <h1 className="text-2xl font-bold mb-1 text-white">Add New Crew</h1>
      <p className="text-sm text-zinc-400 mb-5">
        Create a new crew for emcee and battle participant affiliations.
      </p>
      {error && (
        <div className="mb-4 p-3 bg-red-900 text-red-200 rounded border border-red-700">
          {error}
        </div>
      )}
      <CrewForm action={handleCreateCrew} />
    </div>
  );
}
