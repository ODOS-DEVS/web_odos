"use client";

import { Children, cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from "react";

type ControlProps = { id?: string; "aria-describedby"?: string };

/**
 * A field label that names only the field (UX-018).
 *
 * The seller forms wrapped the label text, the control and its hint in one
 * <label>. A select's accessible name became "Category Choose a category
 * Automobile Baby…", and every hint was read as part of the name. The label
 * now covers the text alone, points at the control with htmlFor, and the hint
 * is joined to the control with aria-describedby.
 *
 * With a single element child, the id and description are put on that child.
 * Anything else, such as a group of controls, is wrapped in a labelled group.
 */
export function LabelledField({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  const base = useId();
  const controlId = `${base}-control`;
  const hintId = `${base}-hint`;
  const labelId = `${base}-label`;
  const only = Children.count(children) === 1 && isValidElement(children) ? (children as ReactElement<ControlProps>) : null;

  return (
    <div className="block">
      {only ? (
        <label id={labelId} htmlFor={only.props.id ?? controlId} className="mb-1.5 block text-sm font-medium">
          {label}
        </label>
      ) : (
        <span id={labelId} className="mb-1.5 block text-sm font-medium">
          {label}
        </span>
      )}
      {only ? (
        cloneElement(only, {
          id: only.props.id ?? controlId,
          "aria-describedby": [only.props["aria-describedby"], hint ? hintId : null].filter(Boolean).join(" ") || undefined,
        })
      ) : (
        <div role="group" aria-labelledby={labelId} aria-describedby={hint ? hintId : undefined}>
          {children}
        </div>
      )}
      {hint && (
        <span id={hintId} className="mt-1 block text-xs text-muted">
          {hint}
        </span>
      )}
    </div>
  );
}
