"use client";

import { useId, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { useSuggestResource } from "@/hooks/use-resources";
import { ApiError } from "@/services/http";
import { cn } from "@/libs/cn";
import type { ResourceAudience } from "@/types/resources";

const WHO: { value: ResourceAudience | ""; label: string }[] = [
  { value: "", label: "Anyone" },
  { value: "shoppers", label: "Shoppers" },
  { value: "product_vendors", label: "People selling products" },
  { value: "service_providers", label: "People offering services" },
];

/**
 * "What should we explain next?" -- the one place the hub listens.
 *
 * Signed-out visitors can send one too: the people who most need something
 * explained are often the ones who have not joined yet.
 */
export function SuggestionForm({
  className,
  initialTopic = "",
  heading = "What should we explain next?",
  description = "Tell us what you'd like to see a video or guide about. The ODOS team reads every suggestion.",
}: {
  className?: string;
  initialTopic?: string;
  heading?: string;
  description?: string;
}) {
  const id = useId();
  const [topic, setTopic] = useState(initialTopic);
  const [details, setDetails] = useState("");
  const [audience, setAudience] = useState<ResourceAudience | "">("");
  const suggest = useSuggestResource();
  const trimmed = topic.trim();
  const tooShort = trimmed.length > 0 && trimmed.length < 3;

  if (suggest.isSuccess) {
    return (
      <section className={cn("rounded-3xl bg-surface-muted p-6 sm:p-8", className)} aria-live="polite">
        <span className="grid size-10 place-items-center rounded-full bg-success-soft text-success">
          <Check className="size-5" aria-hidden />
        </span>
        <h2 className="mt-4 text-lg font-semibold">Thanks, we&apos;ve got it</h2>
        <p className="mt-1 max-w-md text-sm text-muted">
          Your suggestion is with the team that writes these. If it&apos;s something lots of people ask about, it&apos;ll
          show up here.
        </p>
        <button
          type="button"
          onClick={() => {
            suggest.reset();
            setTopic("");
            setDetails("");
          }}
          className="mt-4 text-sm font-semibold text-accent hover:underline"
        >
          Suggest something else
        </button>
      </section>
    );
  }

  const error =
    suggest.error instanceof ApiError
      ? suggest.error.status === 429
        ? "You've sent a few suggestions already. Try again a little later."
        : suggest.error.status === 0
          ? "We couldn't reach ODOS. Check your connection and try again."
          : suggest.error.message
      : suggest.error
        ? "That didn't send. Try again."
        : null;

  return (
    <section className={cn("rounded-3xl bg-surface-muted p-6 sm:p-8", className)} aria-labelledby={`${id}-h`}>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-10">
        <div>
          <h2 id={`${id}-h`} className="text-xl font-semibold sm:text-2xl">
            {heading}
          </h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-muted">{description}</p>
        </div>
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (trimmed.length < 3 || suggest.isPending) return;
            suggest.mutate({
              topic: trimmed.slice(0, 200),
              ...(details.trim() ? { details: details.trim().slice(0, 1000) } : {}),
              ...(audience ? { audience } : {}),
            });
          }}
        >
          <label htmlFor={`${id}-topic`} className="text-sm font-medium">
            Topic
          </label>
          <input
            id={`${id}-topic`}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            maxLength={200}
            required
            placeholder="For example: how delivery fees are worked out"
            className={cn(inputClass, "bg-surface")}
            aria-invalid={tooShort || undefined}
          />
          <label htmlFor={`${id}-details`} className="mt-1 text-sm font-medium">
            Anything else? <span className="font-normal text-muted">(optional)</span>
          </label>
          <textarea
            id={`${id}-details`}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            maxLength={1000}
            rows={3}
            className={cn(inputClass, "h-auto resize-y bg-surface py-3")}
          />
          <div className="mt-1 flex flex-wrap items-end gap-3">
            <div className="min-w-48 flex-1">
              <label htmlFor={`${id}-who`} className="text-sm font-medium">
                Who is it for?
              </label>
              <select
                id={`${id}-who`}
                value={audience}
                onChange={(e) => setAudience(e.target.value as ResourceAudience | "")}
                className={cn(inputClass, "mt-1.5 bg-surface")}
              >
                {WHO.map((w) => (
                  <option key={w.value} value={w.value}>
                    {w.label}
                  </option>
                ))}
              </select>
            </div>
            <Button type="submit" size="lg" disabled={trimmed.length < 3 || suggest.isPending}>
              {suggest.isPending ? "Sending…" : "Send suggestion"}
            </Button>
          </div>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
        </form>
      </div>
    </section>
  );
}
