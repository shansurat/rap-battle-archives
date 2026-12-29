import { splitOrdinalParts } from "../stats";

export function OrdinalText({ value }: { value: number }) {
  const { num, suffix } = splitOrdinalParts(value);
  return (
    <span className="tabular-nums">
      {num}
      <sup className="relative -top-[0.3em] text-[0.68em] leading-none font-semibold ml-[0.5px]">
        {suffix}
      </sup>
    </span>
  );
}
