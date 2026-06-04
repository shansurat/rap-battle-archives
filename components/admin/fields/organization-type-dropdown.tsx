"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type OrganizationTypeOption = {
  value: string;
  label: string;
};

type OrganizationTypeDropdownProps = {
  id?: string;
  value: string;
  placeholder?: string;
  ariaInvalid?: boolean;
  onValueChange: (value: string) => void;
};

const organizationTypeOptions: OrganizationTypeOption[] = [
  { value: "league", label: "League" },
  { value: "media_production", label: "Media Production" },
  { value: "promoter", label: "Promoter" },
  { value: "community", label: "Community" },
  { value: "platform", label: "Platform" },
];

export default function OrganizationTypeDropdown({
  id,
  value,
  placeholder = "Select type",
  ariaInvalid,
  onValueChange,
}: OrganizationTypeDropdownProps) {
  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger
        id={id}
        aria-invalid={ariaInvalid}
        className="!h-11 min-h-11 w-full border-neutral-800 bg-neutral-900 text-white"
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className="z-[130] bg-neutral-900 border-neutral-800 text-neutral-200">
        {organizationTypeOptions.map((option) => (
          <SelectItem key={option.value} value={option.value} className="focus:bg-neutral-800 focus:text-white">
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
