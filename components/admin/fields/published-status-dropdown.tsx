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

const standardStatusOptions: PublishedStatusOption[] = [
  { value: "published", label: "Published" },
  { value: "unlisted", label: "Unlisted" },
  { value: "draft", label: "Draft" },
];

export default function PublishedStatusDropdown({
  id,
  value,
  placeholder = "Select status",
  ariaInvalid,
  options = standardStatusOptions,
  onValueChange,
}: PublishedStatusDropdownProps) {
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
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
