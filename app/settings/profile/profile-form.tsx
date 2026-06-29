"use client";

import { updateProfile } from "./actions";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useState, useId } from "react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import { HelpCircle } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Lock } from "lucide-react";
import { FavoriteEmceeSlot } from "./favorite-emcee-slot";
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, horizontalListSortingStrategy } from "@dnd-kit/sortable";
import { SortableEmceeSlot } from "./sortable-emcee-slot";

const profileFormSchema = z.object({
  username: z.string().min(1, "Username is required"),
  given_name: z.string().optional(),
  family_name: z.string().optional(),
  email: z.string().optional(),
  location: z.string().optional(),
  website: z.string().optional(),
  bio: z.string().optional(),
  favorite_emcee_1_id: z.string().nullable().optional(),
  favorite_emcee_2_id: z.string().nullable().optional(),
  favorite_emcee_3_id: z.string().nullable().optional(),
  favorite_emcee_4_id: z.string().nullable().optional(),
  favorite_emcee_5_id: z.string().nullable().optional(),
});

type ProfileFormValues = z.infer<typeof profileFormSchema>;

import { useRouter } from "next/navigation";

export function ProfileForm({ user, profile }: { user: any; profile: any }) {
  const [isPending, setIsPending] = useState(false);
  const [slotOrder, setSlotOrder] = useState([1, 2, 3, 4, 5]);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [pendingData, setPendingData] = useState<ProfileFormValues | null>(null);
  const dndId = useId();

  const supabase = createClient();
  const router = useRouter();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  function compactSlots(currentOrder: number[], overrides: Record<string, string | null> = {}) {
    // 1. Extract values to see which slots are filled
    const getValue = (slotNum: number) => {
      const key = `favorite_emcee_${slotNum}_id`;
      return overrides[key] !== undefined ? overrides[key] : form.getValues(key as any);
    };

    // 2. Separate filled slots and empty slots to maintain "flush left"
    const filled = currentOrder.filter(slotNum => !!getValue(slotNum));
    const empty = currentOrder.filter(slotNum => !getValue(slotNum));
    
    // 3. Reorder the visual slots so empty ones are pushed to the back
    const newOrder = [...filled, ...empty];
    setSlotOrder(newOrder);
  }

  function handleDragEnd(event: any) {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = slotOrder.indexOf(active.id);
      const newIndex = slotOrder.indexOf(over.id);
      const newOrder = arrayMove(slotOrder, oldIndex, newIndex);
      // Compact the dragged order to flush left
      compactSlots(newOrder);
    }
  }

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      username: profile?.username || "",
      given_name: profile?.given_name || "",
      family_name: profile?.family_name || "",
      email: user?.new_email || user?.email || "",
      location: profile?.location || "",
      website: profile?.website || "",
      bio: profile?.bio || "",
      favorite_emcee_1_id: profile?.favorite_emcee_1_id || null,
      favorite_emcee_2_id: profile?.favorite_emcee_2_id || null,
      favorite_emcee_3_id: profile?.favorite_emcee_3_id || null,
      favorite_emcee_4_id: profile?.favorite_emcee_4_id || null,
      favorite_emcee_5_id: profile?.favorite_emcee_5_id || null,
    },
  });

  async function executeProfileUpdate(data: ProfileFormValues) {
    const newProfileData: any = {
      username: data.username,
      given_name: data.given_name,
      family_name: data.family_name,
      email: data.email,
      location: data.location,
      website: data.website,
      bio: data.bio,
      favorite_emcee_1_id: (data as any)[`favorite_emcee_${slotOrder[0]}_id`] || null,
      favorite_emcee_2_id: (data as any)[`favorite_emcee_${slotOrder[1]}_id`] || null,
      favorite_emcee_3_id: (data as any)[`favorite_emcee_${slotOrder[2]}_id`] || null,
      favorite_emcee_4_id: (data as any)[`favorite_emcee_${slotOrder[3]}_id`] || null,
      favorite_emcee_5_id: (data as any)[`favorite_emcee_${slotOrder[4]}_id`] || null,
    };

    const updates: any = {};
    for (const key in newProfileData) {
      if (key === "email") continue; // Email is handled by Supabase Auth, not the profiles table
      
      let originalValue = profile?.[key] ?? "";
      const newValue = newProfileData[key] ?? "";

      if (originalValue !== newValue) {
        updates[key] = newValue === "" ? null : newValue;
      }
    }

    if (Object.keys(updates).length === 0) {
      // No database changes needed
      toast.success("Profile updated successfully");
      router.refresh();
      return;
    }

    setIsPending(true);

    try {
      if (!user?.id) throw new Error("User ID is missing.");
      
      const { error } = await updateProfile(user.id, updates);

      if (error) {
        toast.error("Failed to update profile", { description: error });
        return;
      }

      toast.success("Profile updated successfully");
      form.reset(newProfileData);
      setSlotOrder([1, 2, 3, 4, 5]);
      router.refresh();
    } catch (err: any) {
      console.error("Error in executeProfileUpdate:", err);
      toast.error("An unexpected error occurred", { description: err?.message || "Unknown error" });
    } finally {
      setIsPending(false);
    }
  }

  const originalEmail = user?.new_email || user?.email || "";

  async function onSubmit(data: ProfileFormValues) {
    if (data.email && data.email !== originalEmail) {
      setPendingData(data);
      setShowPasswordModal(true);
      return;
    }
    await executeProfileUpdate(data);
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!pendingData || !pendingData.email) return;

    setIsVerifying(true);

    // Attempt re-auth
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: passwordInput,
    });

    if (authError) {
      toast.error("Authentication failed", { description: "Incorrect password" });
      setIsVerifying(false);
      return;
    }

    // Auth succeeded, update email instantly
    const { error: updateError } = await supabase.auth.updateUser(
      { email: pendingData.email },
      { emailRedirectTo: `${window.location.origin}/settings/profile` }
    );

    if (updateError) {
      toast.error("Failed to update email", { description: updateError.message });
      setIsVerifying(false);
      return;
    }

    toast.success("Confirmation link sent!", { description: `Please check ${pendingData.email} to verify your new address.` });

    // Proceed with the rest of the profile update
    await executeProfileUpdate(pendingData);

    setIsVerifying(false);
    setShowPasswordModal(false);
    setPasswordInput("");
    setPendingData(null);
  }

  const { isDirty } = form.formState;
  const isOrderDirty = slotOrder.join() !== "1,2,3,4,5";
  const hasChanges = isDirty || isOrderDirty;

  return (
    <>
      <form
        onSubmit={form.handleSubmit(onSubmit, (errors) => {
          console.error("Form Validation Errors:", errors);
          toast.error("Please fill out all required fields correctly.");
        })}
        className="grid grid-cols-1 lg:grid-cols-[1fr_560px] gap-12 lg:gap-20 w-full"
      >
        {/* LEFT COLUMN: Basic Fields */}
        <div className="space-y-6">
          <h2 className="text-xl text-neutral-300 font-sans">Profile</h2>

          {/* Username */}
          <div className="space-y-1.5">
            <Label className="text-neutral-300 text-sm">Username</Label>
            <Input
              {...form.register("username")}
              className="h-12 md:h-10 rounded-none border-neutral-800 bg-neutral-900/50 text-white focus:border-neutral-600 transition-colors"
            />
            {form.formState.errors.username && (
              <p className="text-red-500 text-xs mt-1">{form.formState.errors.username.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label className="text-neutral-300 text-sm">Given name</Label>
              <Input
                {...form.register("given_name")}
                className="h-12 md:h-10 rounded-none border-neutral-800 bg-neutral-900/50 text-white focus:border-neutral-600 transition-colors"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-neutral-300 text-sm">Family name</Label>
              <Input
                {...form.register("family_name")}
                className="h-12 md:h-10 rounded-none border-neutral-800 bg-neutral-900/50 text-white focus:border-neutral-600 transition-colors"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-neutral-300 text-sm">Email address</Label>
              {user.new_email && (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-medium text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-sm border border-amber-500/20">
                    Pending confirmation
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      const supabase = (await import("@/lib/supabase/client")).createClient();
                      const { error } = await supabase.auth.resend({
                        type: "email_change",
                        email: user.email!,
                      });
                      if (error) {
                        alert("Failed to resend: " + error.message);
                      } else {
                        alert("Confirmation email resent! Check your inbox.");
                      }
                    }}
                    className="text-[11px] font-medium text-neutral-400 hover:text-white transition-colors underline underline-offset-2"
                  >
                    Resend
                  </button>
                </div>
              )}
            </div>
            <Input
              {...form.register("email")}
              className="h-12 md:h-10 rounded-none border-neutral-800 bg-neutral-900/50 text-white focus:border-neutral-600 transition-colors"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label className="text-neutral-300 text-sm">Location</Label>
              <Input
                {...form.register("location")}
                className="h-12 md:h-10 rounded-none border-neutral-800 bg-neutral-900/50 text-white focus:border-neutral-600 transition-colors"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-neutral-300 text-sm">Website</Label>
              <Input
              {...form.register("website")}
              className="h-12 md:h-10 rounded-none border-neutral-800 bg-neutral-900/50 text-white focus:border-neutral-600 transition-colors"
              placeholder="https://"
            /></div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-neutral-300 text-sm">Bio</Label>
            <Textarea
              {...form.register("bio")}
              className="min-h-[120px] rounded-none border-neutral-800 bg-neutral-900/50 text-white resize-none focus:border-neutral-600 transition-colors"
            />
          </div>



          {/* Desktop Save Button */}
          <div className="hidden lg:block pt-6">
            <Button
              type="submit"
              disabled={isPending || !hasChanges}
              className="rounded-none font-semibold w-full md:w-auto h-12 md:h-10 bg-white text-black hover:bg-neutral-200"
            >
              {isPending ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </div>

        {/* RIGHT COLUMN: Mount Rushmore */}
        <div className="space-y-6 pt-1">
          <div className="space-y-4">
            <div className="border-b border-neutral-800 pb-2">
              <h2 className="text-[11px] font-bold tracking-[0.15em] text-neutral-400 uppercase">
                Favorite Emcees
              </h2>
            </div>
            <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={slotOrder} strategy={horizontalListSortingStrategy}>
                <div className="grid grid-cols-5 gap-2">
                  {slotOrder.map((slotNum) => {
                    const selectedEmceeIds = [
                      form.watch("favorite_emcee_1_id"),
                      form.watch("favorite_emcee_2_id"),
                      form.watch("favorite_emcee_3_id"),
                      form.watch("favorite_emcee_4_id"),
                      form.watch("favorite_emcee_5_id"),
                    ].filter(Boolean) as string[];

                    return (
                    <Controller
                      key={slotNum}
                      control={form.control}
                      name={`favorite_emcee_${slotNum}_id` as any}
                      render={({ field }) => (
                        <SortableEmceeSlot
                          id={slotNum}
                          value={field.value || ""}
                          disabledIds={selectedEmceeIds}
                          onValueChange={(val) => {
                            field.onChange(val);
                            compactSlots(slotOrder, { [`favorite_emcee_${slotNum}_id`]: val });
                          }}
                        />
                      )}
                    />
                    );
                  })}
                </div>
              </SortableContext>
            </DndContext>
            <p className="text-[11px] text-neutral-500">
              Click a slot to search. Drag to reorder your top 5.
            </p>
          </div>

          {/* Mobile Save Button */}
          <div className="lg:hidden pt-6">
            <Button
              type="submit"
              disabled={isPending || !hasChanges}
              className="rounded-none font-semibold w-full h-12 bg-white text-black hover:bg-neutral-200"
            >
              {isPending ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </div>
      </form>

      <Dialog open={showPasswordModal} onOpenChange={(open) => !isVerifying && setShowPasswordModal(open)}>
        <DialogContent 
          className="bg-neutral-950 border-neutral-800 text-white max-w-[450px] p-6 [&>button]:right-6 [&>button]:top-6 data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-1/2 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-1/2 data-[state=open]:zoom-in-[105%] data-[state=closed]:zoom-out-[105%] data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 transition-all duration-200 ease-out gap-0"
        >
          <div className="flex flex-col items-center mb-6">
            <div className="bg-neutral-900 border border-neutral-800 rounded-full p-3 mb-4">
              <Lock className="w-5 h-5 text-neutral-400" strokeWidth={1.5} />
            </div>
            <DialogHeader className="space-y-1 text-center">
              <DialogTitle className="text-xl font-bold tracking-tight text-white text-center">
                Authentication Required
              </DialogTitle>
              <p className="text-sm text-neutral-400 text-center">
                Please enter your password to change your email address.
              </p>
            </DialogHeader>
          </div>

          <form id="password-form" onSubmit={handlePasswordSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-sm font-medium text-white">Current password</Label>
              <Input
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                className="h-10 border-neutral-800 bg-neutral-900 text-white focus-visible:ring-1 focus-visible:ring-neutral-700 w-full rounded-md px-3"
                required
                disabled={isVerifying}
              />
            </div>
            <Button
              type="submit"
              disabled={isVerifying}
              className="w-full h-10 font-semibold"
            >
              {isVerifying ? "Verifying..." : "Save Changes"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
