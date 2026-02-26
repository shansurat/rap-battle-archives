"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useRef, useState } from "react";

type EmceeFormProps = {
  action: (formData: FormData) => void | Promise<void>;
};

type CrewOption = {
  id: string;
  name: string;
};

export default function EmceeForm({ action }: EmceeFormProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [socialRows, setSocialRows] = useState([{ id: 1 }]);
  const [crews, setCrews] = useState<CrewOption[]>([]);
  const [isLoadingCrews, setIsLoadingCrews] = useState(true);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  useEffect(() => {
    const supabase = createClient();

    async function loadCrews() {
      const { data, error } = await supabase
        .from("crews")
        .select("id, name")
        .order("name", { ascending: true });

      if (!error && data) {
        setCrews(data);
      }

      setIsLoadingCrews(false);
    }

    loadCrews();
  }, []);

  function updatePreview(file: File) {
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

    if (inputRef.current) {
      inputRef.current.files = dataTransfer.files;
    }
  }

  return (
    <form
      action={action}
      encType="multipart/form-data"
      className="w-full max-w-4xl"
    >
      <div className="space-y-10">
        <section className="space-y-6">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">Profile</h2>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_260px] gap-6 items-start">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="md:col-span-2 space-y-1.5">
                <label className="text-sm font-medium text-zinc-200">Emcee ID</label>
                <input
                  name="emcee_id"
                  placeholder="e.g. emc_xxxxx (optional)"
                  className="h-10 px-3 bg-zinc-900 border border-zinc-800 rounded text-white w-full"
                />
                <p className="text-xs text-zinc-500">
                  Leave blank to auto-generate, or provide a custom prefixed ID.
                </p>
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label className="text-sm font-medium text-zinc-200">Stage Name</label>
                <input
                  name="stage_name"
                  placeholder="e.g. Loonie"
                  className="h-10 px-3 bg-zinc-900 border border-zinc-800 rounded text-white w-full"
                  required
                />
                <p className="text-xs text-zinc-500">Primary display name used in rosters and battle cards.</p>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-zinc-200">Full Name</label>
                <input
                  name="full_name"
                  placeholder="Full Name"
                  className="h-10 px-3 bg-zinc-900 border border-zinc-800 rounded text-white w-full"
                />
                <p className="text-xs text-zinc-500">Legal or real name (optional).</p>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-zinc-200">Aliases</label>
                <input
                  name="aliases"
                  placeholder="e.g. King Loon, L"
                  className="h-10 px-3 bg-zinc-900 border border-zinc-800 rounded text-white w-full"
                />
                <p className="text-xs text-zinc-500">Alternate names or nicknames, comma-separated.</p>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-zinc-200">Hometown</label>
                <input
                  name="hometown"
                  placeholder="Hometown"
                  className="h-10 px-3 bg-zinc-900 border border-zinc-800 rounded text-white w-full"
                />
                <p className="text-xs text-zinc-500">City or location associated with the emcee.</p>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-zinc-200">Debut Year</label>
                <input
                  name="debut_year"
                  type="number"
                  inputMode="numeric"
                  min={1900}
                  max={2100}
                  placeholder="e.g. 2012"
                  className="h-10 px-3 bg-zinc-900 border border-zinc-800 rounded text-white w-full"
                />
                <p className="text-xs text-zinc-500">Year they first appeared in notable battles.</p>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-zinc-200">Birthdate</label>
                <input
                  name="birthdate"
                  type="date"
                  className="h-10 px-3 bg-zinc-900 border border-zinc-800 rounded text-white w-full"
                />
                <p className="text-xs text-zinc-500">Date of birth (optional).</p>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-zinc-200">Sex</label>
                <select
                  name="sex"
                  defaultValue=""
                  className="h-10 px-3 bg-zinc-900 border border-zinc-800 rounded text-white w-full"
                >
                  <option value="" disabled>
                    Select sex
                  </option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="non-binary">Non-binary</option>
                  <option value="other">Other</option>
                  <option value="prefer_not_to_say">Prefer not to say</option>
                </select>
                <p className="text-xs text-zinc-500">Demographic field for archive metadata.</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-zinc-200">Avatar</label>
              <div
                onClick={() => inputRef.current?.click()}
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
                    updatePreview(file);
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
                    alt="Avatar preview"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full p-4 flex items-center justify-center text-center">
                    <p className="text-sm text-zinc-400">
                      Drag and drop avatar here, or click to browse.
                    </p>
                  </div>
                )}
              </div>
              <p className="text-xs text-zinc-500">
                Square image works best for consistent roster thumbnails.
              </p>
              <input
                ref={inputRef}
                name="image"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    updatePreview(file);
                  }
                }}
              />
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">Crews</h2>
          </div>

          <div className="space-y-3">
            <p className="text-sm text-zinc-400">
              Link this emcee to one or more crews.
            </p>

            {isLoadingCrews ? (
              <p className="text-xs text-zinc-500">Loading crews...</p>
            ) : crews.length === 0 ? (
              <p className="text-xs text-zinc-500">No crews found. Create crews first.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {crews.map((crew) => (
                  <label
                    key={crew.id}
                    className="flex items-center gap-2 text-sm text-zinc-300 border border-zinc-800 rounded px-3 py-2 bg-zinc-900"
                  >
                    <input
                      type="checkbox"
                      name="crew_id"
                      value={crew.id}
                      className="h-4 w-4 rounded border-zinc-700 bg-zinc-900"
                    />
                    {crew.name}
                  </label>
                ))}
              </div>
            )}

            <label className="flex items-center gap-2 text-sm text-zinc-300">
              <input
                type="checkbox"
                name="is_active_member"
                defaultChecked
                className="h-4 w-4 rounded border-zinc-700 bg-zinc-900"
              />
              Active member in selected crews
            </label>
          </div>
        </section>

        <section className="space-y-4">
          <div className="border-b border-zinc-800 pb-2 flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-zinc-100">Socials</h2>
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

          <p className="text-sm text-zinc-400">
            Add one or more social profile links for this emcee.
          </p>

          <div className="space-y-3">
            {socialRows.map((row, index) => (
              <div key={row.id} className="grid grid-cols-1 md:grid-cols-[160px_minmax(0,1fr)_90px] gap-2 items-start">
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
        </section>

        <section className="space-y-4">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">Status</h2>
          </div>
          <div className="space-y-3">
            <div className="space-y-1">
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
              <p className="text-xs text-zinc-500">Inactive emcees stay in records but can be marked as retired/inactive.</p>
            </div>

            <div className="space-y-1">
              <label className="flex items-center gap-3 text-sm text-zinc-300 select-none">
                <span className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    name="is_official_roster"
                    defaultChecked
                    className="sr-only peer"
                  />
                  <div className="w-10 h-6 bg-zinc-700 rounded-full peer peer-checked:bg-green-500 transition-colors"></div>
                  <div className="absolute left-1 top-1 w-4 h-4 bg-white rounded-full shadow-md transition-transform peer-checked:translate-x-4"></div>
                </span>
                <span>Is Official Roster</span>
              </label>
              <p className="text-xs text-zinc-500">Unchecked entries are hidden from the official public roster.</p>
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <div className="border-b border-zinc-800 pb-2">
            <h2 className="text-base font-semibold text-zinc-100">Bio (Markdown)</h2>
          </div>
          <textarea
            name="bio"
            placeholder="# Early Years\n\n- Battle rap origins\n- Major milestones\n\n**Notable style:** ..."
            rows={10}
            className="w-full p-3 bg-zinc-900 border border-zinc-800 rounded text-zinc-100 font-mono text-sm leading-6"
          />
          <p className="text-sm text-zinc-400">
            Write the profile in Markdown. You can use headings, lists, links, emphasis, and line breaks.
          </p>
        </section>
      </div>

      <div className="pt-5">
        <button
          type="submit"
          className="bg-red-600 text-white font-bold px-5 py-2 rounded hover:bg-red-500 transition-colors"
        >
          Create Emcee
        </button>
      </div>
    </form>
  );
}
