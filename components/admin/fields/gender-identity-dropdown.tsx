"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type GenderIdentityOption = {
  value: string;
  label: string;
};

type GenderIdentityDropdownProps = {
  id?: string;
  value: string;
  placeholder?: string;
  ariaInvalid?: boolean;
  onValueChange: (value: string) => void;
};

const genderIdentityOptions: GenderIdentityOption[] = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "non_binary", label: "Non-binary" },
  { value: "other", label: "Other" },
  { value: "prefer_not_to_say", label: "Prefer not to say" },
  { value: "unknown", label: "Unknown" },
];

export default function GenderIdentityDropdown({
  id,
  value,
  placeholder = "Select gender identity",
  ariaInvalid,
  onValueChange,
}: GenderIdentityDropdownProps) {
  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger
        id={id}
        aria-invalid={ariaInvalid}
        className="!h-11 min-h-11 w-full border-neutral-800 bg-neutral-900 text-white"
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className="z-[130]">
        {genderIdentityOptions.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
