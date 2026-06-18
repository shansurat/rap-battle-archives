import { useFormContext } from "react-hook-form";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import EventDropdown from "@/components/admin/fields/event-dropdown";
import TournamentDropdown from "@/components/admin/fields/tournament-dropdown";
import DivisionDropdown from "@/components/admin/fields/division-dropdown";
import EmceeDropdown from "@/components/admin/fields/emcee-dropdown";
import { BattleFormInitialValues } from "@/types/admin/battle-form";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

interface BattleBasicInfoFieldsProps {
  setEmceeNames: React.Dispatch<React.SetStateAction<Record<string, string>>>;
}

export function BattleBasicInfoFields({ setEmceeNames }: BattleBasicInfoFieldsProps) {
  const { register, watch, setValue } = useFormContext<BattleFormInitialValues>();

  return (
    <>
      <section id="battle-form-details-section" className="space-y-6">
        <div className="border-b border-neutral-800 pb-2">
          <h2 className="text-base font-semibold text-neutral-100">Event Details</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-1.5">
            <Label className="text-neutral-300 text-sm">Event</Label>
            <EventDropdown
              value={watch("event_id") || ""}
              onValueChange={(val) => setValue("event_id", val, { shouldDirty: true })}
              placeholder="Select an Event..."
            />
            <input type="hidden" {...register("event_id")} />
          </div>

          <div className="space-y-1.5">
            <Label className="text-neutral-300 text-sm">Division</Label>
            <DivisionDropdown
              value={watch("division_id") || ""}
              onValueChange={(val) => setValue("division_id", val, { shouldDirty: true })}
              placeholder="Select a Division..."
            />
            <input type="hidden" {...register("division_id")} />
          </div>
        </div>
      </section>

      <section id="battle-form-tournament-section" className="space-y-6">
        <div className="border-b border-neutral-800 pb-2">
          <h2 className="text-base font-semibold text-neutral-100">Tournament Details</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-1.5">
            <Label className="text-neutral-300 text-sm">Tournament</Label>
            <TournamentDropdown
              value={watch("tournament_id") || ""}
              onValueChange={(val) => {
                setValue("tournament_id", val, { shouldDirty: true });
                if (!val) setValue("tournament_stage", "");
              }}
              placeholder="Select a Tournament..."
            />
            <input type="hidden" {...register("tournament_id")} />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="tournament_stage"
              className={cn(
                "text-neutral-300 text-sm transition-opacity",
                !watch("tournament_id") && "opacity-50"
              )}
            >
              Tournament Stage
            </Label>
            <Input
              id="tournament_stage"
              placeholder={watch("tournament_id") ? "e.g. Quarterfinals" : "Select tournament first..."}
              disabled={!watch("tournament_id")}
              className="h-11 border-neutral-800 bg-neutral-900 text-white disabled:opacity-50 disabled:cursor-not-allowed"
              {...register("tournament_stage")}
            />
          </div>
        </div>
      </section>

      <section className="space-y-6">
        <div className="border-b border-neutral-800 pb-2">
          <h2 className="text-base font-semibold text-neutral-100">Format & Settings</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="name" className="text-neutral-300 text-sm">Battle Name (Optional Override)</Label>
            <Input
              id="name"
              placeholder="e.g. Special Match: Emcee A vs Emcee B"
              className="h-11 border-neutral-800 bg-neutral-900 text-white focus:border-purple-500/50 transition-colors"
              {...register("name")}
            />
            <p className="text-[10px] text-neutral-500 italic px-1">If left blank, the title will be automatically generated from participants (e.g. &quot;Emcee A vs Emcee B&quot;).</p>
          </div>

          <div className="space-y-1.5">
            <Label className="text-neutral-300 text-sm">Match Format</Label>
            <Select
              value={watch("match_format") || "1v1"}
              onValueChange={(value) => {
                setValue("match_format", value, { shouldValidate: true, shouldDirty: true });
              }}
            >
              <SelectTrigger className="h-11 border-neutral-800 bg-neutral-900 text-white w-[100%] max-w-[100%] min-w-0">
                <SelectValue placeholder="Format" />
              </SelectTrigger>
              <SelectContent className="z-[130]">
                <SelectItem value="1v1">1v1</SelectItem>
                <SelectItem value="2v2">2v2</SelectItem>
                <SelectItem value="3v3">3v3</SelectItem>
                <SelectItem value="5v5">5v5</SelectItem>
                <SelectItem value="3way">3-Way</SelectItem>
                <SelectItem value="royal_rumble">Royal Rumble</SelectItem>
                <SelectItem value="handicap">Handicap</SelectItem>
                <SelectItem value="1v1_noshow">1v1 (No-Show)</SelectItem>
              </SelectContent>
            </Select>
            <input type="hidden" {...register("match_format")} />
          </div>

          <div className="space-y-1.5">
            <Label className="text-neutral-300 text-sm">Vocal Format</Label>
            <Select
              value={watch("vocal_format") || "a_cappella"}
              onValueChange={(value) => setValue("vocal_format", value, { shouldValidate: true, shouldDirty: true })}
            >
              <SelectTrigger className="h-11 border-neutral-800 bg-neutral-900 text-white w-[100%] max-w-[100%] min-w-0">
                <SelectValue placeholder="Vocal Format" />
              </SelectTrigger>
              <SelectContent className="z-[130]">
                <SelectItem value="a_cappella">A Cappella</SelectItem>
                <SelectItem value="on_beat">On Beat</SelectItem>
                <SelectItem value="written">Written</SelectItem>
                <SelectItem value="freestyle">Freestyle</SelectItem>
              </SelectContent>
            </Select>
            <input type="hidden" {...register("vocal_format")} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="primary_language" className="text-neutral-300 text-sm">Primary Language</Label>
            <Input
              id="primary_language"
              placeholder="e.g. Tagalog"
              className="h-11 border-neutral-800 bg-neutral-900 text-white"
              {...register("primary_language")}
            />
          </div>

          <div className="space-y-4 pt-1">
            <div className="flex items-center space-x-3">
              <Switch
                id="is_promo"
                checked={watch("is_promo") || false}
                onCheckedChange={(checked) => setValue("is_promo", checked, { shouldDirty: true })}
                className="data-[state=checked]:bg-amber-500"
              />
              <div className="space-y-0.5">
                <Label htmlFor="is_promo" className="text-neutral-300 text-sm font-medium">Promo Battle</Label>
                <p className="text-[11px] text-neutral-500">Unjudged promo battle (does not affect win/loss stats).</p>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              <Switch
                id="is_tryout"
                checked={watch("is_tryout") || false}
                onCheckedChange={(checked) => setValue("is_tryout", checked, { shouldDirty: true })}
                className="data-[state=checked]:bg-amber-500"
              />
              <div className="space-y-0.5">
                <Label htmlFor="is_tryout" className="text-neutral-300 text-sm font-medium">Tryout Battle</Label>
                <p className="text-[11px] text-neutral-500">An audition battle for new emcees.</p>
              </div>
            </div>
            <input type="hidden" {...register("is_promo")} />
            <input type="hidden" {...register("is_tryout")} />
          </div>
        </div>
      </section>

      <section className="space-y-6">
        <div className="border-b border-neutral-800 pb-2">
          <h2 className="text-base font-semibold text-neutral-100">Host</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-1.5">
            <Label className="text-neutral-300 text-sm">Emcee Host</Label>
            <EmceeDropdown
              value={watch("host_id") || ""}
              onValueChange={(val) => setValue("host_id", val, { shouldDirty: true })}
              onSelectOption={(emcee) => {
                if (emcee) {
                  setEmceeNames((prev) => ({ ...prev, [emcee.id]: emcee.stage_name || "" }));
                }
              }}
              placeholder="Select Host Emcee..."
            />
            <input type="hidden" {...register("host_id")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="guest_host_name" className="text-neutral-300 text-sm">Guest Host Name</Label>
            <Input
              id="guest_host_name"
              placeholder="Guest Host (if not emcee)"
              className="h-11 border-neutral-800 bg-neutral-900 text-white"
              {...register("guest_host_name")}
            />
          </div>
        </div>
      </section>
    </>
  );
}
