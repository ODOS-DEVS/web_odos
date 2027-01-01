"use client";

import { inputClass } from "@/components/ui/field";
import { TogglePill } from "@/components/ui/toggle-pill";
import { splitLandmark, tidyLandmark, WHERE_WORDS } from "@/libs/address-words";
import { cn } from "@/libs/cn";

/** "Opposite", then "Melcom": how people here say where they live. Kept as one line of words. */
export function LandmarkField({
  id,
  value,
  onChange,
  required = false,
  className,
}: {
  id: string;
  value: string;
  onChange: (landmark: string) => void;
  required?: boolean;
  className?: string;
}) {
  const { word, place } = splitLandmark(value);
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-medium">
        What is it near?
      </label>
      <p id={`${id}-help`} className="mt-0.5 mb-2 text-xs text-muted">
        A shop, church, school or junction people around you know.
      </p>
      <div role="group" aria-label="Where it is from there" className="mb-2.5 flex flex-wrap gap-2">
        {WHERE_WORDS.map((one) => (
          <TogglePill key={one} selected={one === word} onClick={() => onChange(`${one} ${place}`)}>
            {one}
          </TogglePill>
        ))}
      </div>
      <input
        id={id}
        value={place}
        required={required && !tidyLandmark(value)}
        aria-describedby={`${id}-help`}
        placeholder="eg. Melcom"
        autoComplete="off"
        maxLength={200}
        onChange={(event) => onChange(word ? `${word} ${event.target.value}` : event.target.value)}
        className={cn(inputClass)}
      />
    </div>
  );
}
