"use client";

import { useId, useState } from "react";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Field, inputClass } from "@/components/ui/field";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { GHANA_REGIONS, getCitiesForRegion, matchGhanaRegion } from "@/libs/ghana-locations";
import { cn } from "@/libs/cn";
import { LONGEST_PLACE, placeNameProblem, tidyPlaceName } from "@/libs/place-name";

function SearchableSelect({
  id,
  name,
  value,
  options,
  placeholder,
  searchPlaceholder,
  emptyMessage,
  disabled = false,
  required = false,
  ownLabel,
  onChange,
}: {
  id: string;
  name: string;
  value: string;
  options: readonly string[];
  placeholder: string;
  searchPlaceholder: string;
  emptyMessage: string;
  disabled?: boolean;
  required?: boolean;
  /**
   * Lets people write a town that isn't listed, from a row that is always in
   * sight. The dataset will never hold every community in Ghana. Regions don't
   * have this: there are exactly sixteen, and the API refuses a seventeenth.
   */
  ownLabel?: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [writing, setWriting] = useState(false);
  const listId = `${id}-options`;

  const typed = query.trim();
  const alreadyListed = options.some((option) => option.toLowerCase() === typed.toLowerCase());
  const own = tidyPlaceName(typed);
  const offerOwn = Boolean(ownLabel) && !alreadyListed && !placeNameProblem(typed);

  const choose = (next: string) => {
    onChange(next);
    setQuery("");
    setOpen(false);
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setWriting(false);
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-required={required}
          disabled={disabled}
          className={cn(inputClass, "flex items-center justify-between gap-3 text-left")}
        >
          <span className={cn("truncate", !value && "text-muted/70")}>{value || placeholder}</span>
          <ChevronsUpDown className="size-4 shrink-0 text-muted" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)]">
        {writing ? (
          <OwnTown
            id={`${id}-own`}
            start={typed}
            onUse={(name) => choose(options.find((option) => option.toLowerCase() === name.toLowerCase()) ?? name)}
            onBack={() => setWriting(false)}
          />
        ) : (
          <Command>
            <CommandInput placeholder={searchPlaceholder} value={query} onValueChange={setQuery} />
            <CommandList id={listId}>
              {offerOwn ? null : <CommandEmpty>{emptyMessage}</CommandEmpty>}
              {offerOwn ? (
                <CommandGroup>
                  <CommandItem
                    value={typed}
                    onSelect={() => choose(own)}
                  >
                    <Plus className="mr-2 size-4 shrink-0" aria-hidden />
                    Use &ldquo;{own}&rdquo;
                  </CommandItem>
                </CommandGroup>
              ) : null}
              <CommandGroup>
                {options.map((option) => (
                  <CommandItem
                    key={option}
                    value={option}
                    onSelect={() => choose(option)}
                  >
                    <Check className={cn("mr-2 size-4 shrink-0", value === option ? "opacity-100" : "opacity-0")} aria-hidden />
                    {option}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
            {ownLabel ? (
              <button
                type="button"
                onClick={() => setWriting(true)}
                className="flex min-h-11 w-full items-center border-t border-line px-4 text-left text-sm font-medium hover:bg-surface-muted"
              >
                <Plus className="mr-2 size-4 shrink-0" aria-hidden />
                {ownLabel}
              </button>
            ) : null}
          </Command>
        )}
      </PopoverContent>
      <input type="hidden" name={name} value={value} />
    </Popover>
  );
}

/** A town that isn't in the list, written by hand. It sits inside a page's form, so Enter must not send that one. */
function OwnTown({ id, start, onUse, onBack }: { id: string; start: string; onUse: (name: string) => void; onBack: () => void }) {
  const [typed, setTyped] = useState(start);
  const [problem, setProblem] = useState<string>();

  const accept = () => {
    const wrong = placeNameProblem(typed);
    if (wrong) setProblem(wrong);
    else onUse(tidyPlaceName(typed));
  };

  return (
    <div className="space-y-3 rounded-xl bg-surface p-4 text-foreground">
      <Field
        id={id}
        name=""
        label="Name of your town"
        placeholder="eg. Agbozume"
        autoFocus
        autoComplete="off"
        maxLength={LONGEST_PLACE}
        value={typed}
        error={problem}
        onChange={(event) => {
          setTyped(event.target.value);
          setProblem(undefined);
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          accept();
        }}
      />
      <div className="flex gap-2">
        <Button type="button" size="sm" onClick={accept}>
          Use this town
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onBack}>
          Back to the list
        </Button>
      </div>
    </div>
  );
}

/**
 * Region, and the towns inside it — the same pair of dropdowns the mobile app uses, from the same
 * dataset. Picking a region narrows the towns; a town saved earlier that is not in the list (an
 * older free-text value, or one typed on another client) is kept as an option so editing a profile
 * never silently drops it.
 */
export function RegionCitySelect({
  region,
  city,
  onRegionChange,
  onCityChange,
  required = false,
  cityLabel = "Town / city",
  idPrefix,
}: {
  region: string;
  city: string;
  onRegionChange: (region: string) => void;
  onCityChange: (city: string) => void;
  required?: boolean;
  cityLabel?: string;
  /** Set when two of these can appear on one page, so the label/input ids stay unique. */
  idPrefix?: string;
}) {
  const generatedId = useId();
  const prefix = idPrefix ?? generatedId;
  const regionId = `${prefix}-region`;
  const cityId = `${prefix}-city`;

  const towns = getCitiesForRegion(region, city);

  const onRegion = (next: string) => {
    onRegionChange(next);
    // The towns list changes with the region, so a town from the old one would be wrong.
    if (city && !getCitiesForRegion(next).includes(city)) onCityChange("");
  };

  return (
    <>
      <div>
        <label htmlFor={regionId} className="mb-1.5 block text-sm font-medium">
          Region
        </label>
        <SearchableSelect
          id={regionId}
          name="region"
          required={required}
          // Falls back to the raw value rather than "" so a custom region
          // already on the record stays visible instead of looking unset.
          value={matchGhanaRegion(region) ?? region ?? ""}
          options={GHANA_REGIONS}
          placeholder="Select a region"
          searchPlaceholder="Search regions..."
          emptyMessage="No region found."
          onChange={onRegion}
        />
      </div>

      <div>
        <label htmlFor={cityId} className="mb-1.5 block text-sm font-medium">
          {cityLabel}
        </label>
        <SearchableSelect
          id={cityId}
          name="city"
          required={required}
          value={city}
          disabled={towns.length === 0}
          options={towns}
          placeholder={towns.length === 0 ? "Pick a region first" : `Select a ${cityLabel.toLowerCase()}`}
          searchPlaceholder="Search towns..."
          emptyMessage={`No ${cityLabel.toLowerCase()} found.`}
          ownLabel="My town isn’t listed"
          onChange={onCityChange}
        />
      </div>
    </>
  );
}
