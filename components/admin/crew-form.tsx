"use client";

import { useEffect, useRef, useState } from "react";

type CrewFormProps = {
  action: (formData: FormData) => void | Promise<void>;
};

export default function CrewForm({ action }: CrewFormProps) {
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [socialRows, setSocialRows] = useState([{ id: 1 }]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  function updateLogoPreview(file: File) {
    if (!file.type.startsWith("image/")) {
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    const url = URL.createObjectURL(file);
    setPreviewUrl(url);

    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(file);

    if (logoInputRef.current) {
      logoInputRef.current.files = dataTransfer.files;
    }
  }

  return (
    <form
      action={action}
      className="w-full max-w-4xl"
    >
      <div className="space-y-8">
        <section className="space-y-5 relative">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">
              Crew Profile
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_260px] gap-6 items-start">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="md:col-span-2 space-y-1.5">
                <label className="text-sm font-medium text-zinc-200">
                  Crew ID <span className="text-red-500">*</span>
                </label>
                <input
                  name="crew_id"
                  placeholder="e.g. uprising"
                  className="h-10 px-3 bg-zinc-900 border border-zinc-800 rounded text-white w-full"
                  required
                />
                <p className="text-xs text-zinc-500">
                  Unique text identifier for this crew (required).
                </p>
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label className="text-sm font-medium text-zinc-200">
                  Crew Name <span className="text-red-500">*</span>
                </label>
                <input
                  name="name"
                  placeholder="e.g. Uprising Fam"
                  className="h-10 px-3 bg-zinc-900 border border-zinc-800 rounded text-white w-full"
                  required
                />
                <p className="text-xs text-zinc-500">
                  Official crew name used across roster and battle records.
                </p>
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label className="text-sm font-medium text-zinc-200">
                  Aliases
                </label>
                <input
                  name="aliases"
                  placeholder="e.g. Uprising, UPR"
                  className="h-10 px-3 bg-zinc-900 border border-zinc-800 rounded text-white w-full"
                />
                <p className="text-xs text-zinc-500">
                  Comma-separated list of other names the crew is known by.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-zinc-200">
                  Region
                </label>
                <input
                  name="region"
                  placeholder="e.g. Metro Manila"
                  className="h-10 px-3 bg-zinc-900 border border-zinc-800 rounded text-white w-full"
                />
                <p className="text-xs text-zinc-500">
                  Primary location or region associated with this crew.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-zinc-200">
                  Country
                </label>
                <input
                  name="country"
                  placeholder="e.g. Philippines"
                  className="h-10 px-3 bg-zinc-900 border border-zinc-800 rounded text-white w-full"
                />
                <p className="text-xs text-zinc-500">
                  Country where the crew is based.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-zinc-200">
                  Founded Year
                </label>
                <input
                  name="founded_year"
                  type="number"
                  min={1900}
                  max={2100}
                  placeholder="e.g. 2014"
                  className="h-10 px-3 bg-zinc-900 border border-zinc-800 rounded text-white w-full"
                />
                <p className="text-xs text-zinc-500">
                  Year the crew was formed (optional).
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-zinc-200">
                  Status
                </label>
                <label className="flex items-center gap-3 text-sm text-zinc-300 select-none">
                  <span className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      name="is_active"
                      defaultChecked
                      className="sr-only peer"
                    />
                    <div className="w-10 h-6 bg-zinc-700 rounded-full peer peer-checked:bg-green-500 transition-colors"></div>
                    <div className="absolute left-1 top-1 w-4 h-4 bg-white rounded-full shadow-md transition-transform peer-checked:translate-x-4"></div>
                  </span>
                  <span>Is Active</span>
                </label>
                <p className="text-xs text-zinc-500">
                  Inactive crews remain in records but are flagged as inactive.
                </p>
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label className="text-sm font-medium text-zinc-200">
                  Description (Markdown)
                </label>
                <textarea
                  name="description"
                  rows={8}
                  placeholder="# Crew Background\n\n- Origin story\n- Members and style\n\n**Notable battles:** ..."
                  className="p-3 bg-zinc-900 border border-zinc-800 rounded text-white w-full font-mono text-sm leading-6"
                />
                <p className="text-xs text-zinc-500">
                  Markdown supported (headings, lists, links, emphasis). Use
                  this to summarize crew history and identity.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-zinc-200">
                Logo <span className="text-red-500">*</span>
              </label>
              <div
                onClick={() => logoInputRef.current?.click()}
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={(event) => {
                  event.preventDefault();
                  setIsDragging(false);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  setIsDragging(false);

                  const file = event.dataTransfer.files?.[0];
                  if (file) {
                    updateLogoPreview(file);
                  }
                }}
                className={`w-full aspect-square border border-dashed rounded-md cursor-pointer transition-colors overflow-hidden ${
                  isDragging
                    ? "border-red-500 bg-zinc-800"
                    : "border-zinc-700 bg-zinc-900 hover:border-zinc-500"
                }`}
              >
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Crew logo preview"
                    className="h-full w-full object-contain p-4"
                  />
                ) : (
                  <div className="h-full w-full p-4 flex items-center justify-center text-center">
                    <p className="text-sm text-zinc-400">
                      Drag and drop logo here, or click to browse.
                    </p>
                  </div>
                )}
              </div>
              <input
                ref={logoInputRef}
                name="logo"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    updateLogoPreview(file);
                  }
                }}
              />
              <p className="text-xs text-zinc-500">
                Uploads to storage bucket{" "}
                <span className="font-mono">images</span> in folder{" "}
                <span className="font-mono">crews/</span>.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="border-b border-zinc-800 pb-2 flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-zinc-100">
                Social Links
              </h3>
              <button
                type="button"
                onClick={() => {
                  setSocialRows((prev) => [...prev, { id: Date.now() }]);
                }}
                className="px-2.5 py-1.5 rounded text-xs font-semibold bg-zinc-800 text-zinc-200 border border-zinc-700 hover:bg-zinc-700 transition-colors"
              >
                Add Social
              </button>
            </div>

            <div className="space-y-3">
              {socialRows.map((row, index) => (
                <div
                  key={row.id}
                  className="grid grid-cols-1 md:grid-cols-[160px_minmax(0,1fr)_90px] gap-2 items-start"
                >
                  <input
                    name="social_platform"
                    placeholder="Platform"
                    className="h-10 px-3 bg-zinc-900 border border-zinc-800 rounded text-white w-full"
                  />
                  <input
                    name="social_url"
                    type="url"
                    placeholder="https://..."
                    className="h-10 px-3 bg-zinc-900 border border-zinc-800 rounded text-white w-full"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setSocialRows((prev) => {
                        if (prev.length === 1) {
                          return prev;
                        }

                        return prev.filter((item) => item.id !== row.id);
                      });
                    }}
                    disabled={socialRows.length === 1 && index === 0}
                    className="h-10 px-3 rounded text-xs font-semibold bg-zinc-800 text-zinc-300 border border-zinc-700 hover:bg-zinc-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>

            <p className="text-xs text-zinc-500">
              Add social profiles for this crew (e.g. YouTube, Facebook,
              Instagram).
            </p>
          </div>
        </section>
      </div>

      <div className="pt-5">
        <button
          type="submit"
          className="bg-red-600 text-white font-bold px-5 py-2 rounded hover:bg-red-500 transition-colors"
        >
          Create Crew
        </button>
      </div>
    </form>
  );
}
