"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type OperatingStatusOption = {
  value: string;
  label: string;
};

type OperatingStatusDropdownProps = {
  id?: string;
  value: string;
  placeholder?: string;
  ariaInvalid?: boolean;
  onValueChange: (value: string) => void;
};

const operatingStatusOptions: OperatingStatusOption[] = [
  { value: "active", label: "Active" },
  { value: "hiatus", label: "Hiatus" },
  { value: "defunct", label: "Defunct" },
  { value: "unknown", label: "Unknown" },
];

export default function OperatingStatusDropdown({
  id,
  value,
  placeholder = "Select operating status",
  ariaInvalid,
  onValueChange,
}: OperatingStatusDropdownProps) {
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
        {operatingStatusOptions.map((option) => (
          <SelectItem key={option.value} value={option.value} className="focus:bg-neutral-800 focus:text-white">
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
