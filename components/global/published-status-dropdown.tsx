"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type PublishedStatusOption = {
  value: string;
  label: string;
};

type PublishedStatusDropdownProps = {
  id?: string;
  value: string;
  placeholder?: string;
  ariaInvalid?: boolean;
  options?: PublishedStatusOption[];
  onValueChange: (value: string) => void;
};

const defaultDivisionStatusOptions: PublishedStatusOption[] = [
  { value: "active", label: "Published" },
  { value: "inactive", label: "Unlisted" },
  { value: "archived", label: "Draft" },
];

export default function PublishedStatusDropdown({
  id,
  value,
  placeholder = "Select status",
  ariaInvalid,
  options = defaultDivisionStatusOptions,
  onValueChange,
}: PublishedStatusDropdownProps) {
  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger
        id={id}
        aria-invalid={ariaInvalid}
        className="!h-11 min-h-11 w-full border-zinc-800 bg-zinc-900 text-white"
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className="z-[130]">
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
