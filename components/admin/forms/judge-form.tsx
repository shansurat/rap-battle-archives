"use client";

import { useState, useTransition, useEffect } from "react";
import { Loader2 } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import EmceeDropdown from "@/components/admin/fields/emcee-dropdown";

interface JudgeFormProps {
  mode: "add" | "edit";
  initialValues?: {
    id?: string;
    guest_name?: string | null;
    emcee_id?: string | null;
    emcee?: { stage_name: string } | null;
  };
  action: (formData: FormData) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

export default function JudgeForm({
  mode,
  initialValues = {},
  action,
  onClose,
}: JudgeFormProps) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const isInitiallyEmcee = !!initialValues.emcee_id;
  const [isEmcee, setIsEmcee] = useState(mode === "edit" ? isInitiallyEmcee : true);

  const [guestName, setGuestName] = useState(initialValues.guest_name || "");
  const [emceeId, setEmceeId] = useState(initialValues.emcee_id || "");

  useEffect(() => {
    if (initialValues) {
      if (initialValues.emcee_id) {
        setIsEmcee(true);
        setEmceeId(initialValues.emcee_id);
      } else if (initialValues.guest_name) {
        setIsEmcee(false);
        setGuestName(initialValues.guest_name);
      }
    }
  }, [initialValues]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (isEmcee && !emceeId) {
      setError("Please select an Emcee.");
      return;
    }

    if (!isEmcee && !guestName.trim()) {
      setError("Please enter a guest name.");
      return;
    }

    const formData = new FormData();
    if (mode === "edit" && initialValues.id) {
      formData.append("id", initialValues.id);
    }
    
    if (isEmcee) {
      formData.append("emcee_id", emceeId);
    } else {
      formData.append("guest_name", guestName.trim());
    }

    startTransition(async () => {
      try {
        const result = await action(formData);
        if (result.ok) {
          onClose();
        } else {
          setError(result.error || `Failed to ${mode} judge`);
        }
      } catch (err: any) {
        setError(err?.message || "An unexpected error occurred.");
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto px-6 py-6 custom-scrollbar bg-black/40">
        {error && (
          <div className="mb-6 rounded-none border border-red-900/50 bg-red-950/20 p-4 text-sm text-red-400">
            {error}
          </div>
        )}

        <div className="space-y-8">
          <div className="space-y-4 border border-neutral-800 bg-neutral-900/50 p-5 rounded-none">
            <Label className="text-xs font-bold uppercase tracking-widest text-neutral-400">
              Judge Type
            </Label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 text-sm text-neutral-300 cursor-pointer">
                <input
                  type="radio"
                  checked={isEmcee}
                  onChange={() => {
                    setIsEmcee(true);
                    setGuestName("");
                  }}
                  className="accent-purple-500"
                />
                Emcee
              </label>
              <label className="flex items-center gap-2 text-sm text-neutral-300 cursor-pointer">
                <input
                  type="radio"
                  checked={!isEmcee}
                  onChange={() => {
                    setIsEmcee(false);
                    setEmceeId("");
                  }}
                  className="accent-purple-500"
                />
                Guest
              </label>
            </div>
          </div>

          <div className="space-y-4">
            {isEmcee ? (
              <div className="space-y-2">
                <Label htmlFor="emcee_id" className="text-xs font-bold uppercase tracking-widest text-neutral-400">
                  Select Emcee <span className="text-red-500">*</span>
                </Label>
                <EmceeDropdown
                  value={emceeId}
                  onValueChange={setEmceeId}
                  placeholder="Select Emcee..."
                />
                <p className="text-[10px] text-neutral-500">
                  Select an existing emcee from the roster.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="guest_name" className="text-xs font-bold uppercase tracking-widest text-neutral-400">
                  Guest Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="guest_name"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Enter guest name"
                  className="bg-black border-neutral-800 text-white rounded-none focus-visible:ring-1 focus-visible:ring-purple-500"
                />
                <p className="text-[10px] text-neutral-500">
                  Enter the name of the guest judge.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="border-t border-neutral-800 bg-black p-6 shrink-0">
        <div className="flex justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isPending}
            className="rounded-none border-neutral-800 bg-transparent text-white hover:bg-neutral-900 hover:text-white"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isPending}
            className="rounded-none bg-white text-black hover:bg-neutral-200 min-w-[120px]"
          >
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin text-neutral-500" />
            ) : mode === "add" ? (
              "Add Judge"
            ) : (
              "Save Changes"
            )}
          </Button>
        </div>
      </div>
    </form>
  );
}
