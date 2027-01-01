"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Eye, EyeOff, LayoutGrid, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { inputClass } from "@/components/ui/field";
import { QueryError } from "@/components/ui/query-error";
import { PageHeader, Panel, SkeletonRows, MetaList } from "@/components/vendor/vendor-ui";
import {
  useCreateStoreSection,
  useDeleteStoreSection,
  useReorderStoreSections,
  useUpdateStoreSection,
  useVendorStoreSections,
} from "@/hooks/use-vendor-store";
import { SectionEditor } from "@/components/vendor/store/section-editor";
import type { VendorStoreSection } from "@/types/vendor";

/** Sections are the rows a shopper scrolls on your storefront, in the order set here. */
export function StoreSectionsView() {
  const query = useVendorStoreSections();
  const create = useCreateStoreSection();
  const update = useUpdateStoreSection();
  const remove = useDeleteStoreSection();
  const reorder = useReorderStoreSections();

  const [title, setTitle] = useState("");
  const [deleting, setDeleting] = useState<VendorStoreSection | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [editing, setEditing] = useState<VendorStoreSection | null>(null);

  const sections = query.data ?? [];

  const move = (index: number, direction: -1 | 1) => {
    const next = [...sections];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    reorder.mutate(
      next.map((s) => s.id),
      { onError: (e) => toast.error(e instanceof Error ? e.message : "We couldn't reorder your sections.") },
    );
  };

  if (query.isError) {
    return <QueryError title="We couldn't load your storefront sections" error={query.error} onRetry={() => query.refetch()} />;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Storefront"
        description="Group your products into rows shoppers scroll through on your store page."
      />

      <Panel className="p-4 sm:p-5">
        <form
          className="flex flex-col gap-3 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            const trimmed = title.trim();
            if (!trimmed) return;
            create.mutate({ title: trimmed }, {
              onSuccess: () => {
                toast.success(`"${trimmed}" added`);
                setTitle("");
              },
              onError: (e) => toast.error(e instanceof Error ? e.message : "We couldn't add that section."),
            });
          }}
        >
          <input
            className={`${inputClass} min-w-0 sm:flex-1`}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="New section name, e.g. New arrivals"
            maxLength={80}
            aria-label="New section name"
          />
          <Button type="submit" className="shrink-0" disabled={create.isPending || !title.trim()}>
            <Plus className="size-4" aria-hidden />
            Add section
          </Button>
        </form>
      </Panel>

      {query.isPending ? (
        <SkeletonRows count={3} />
      ) : sections.length === 0 ? (
        <EmptyState
          icon={<LayoutGrid className="size-10 text-muted" aria-hidden />}
          title="No sections yet"
          description="Without sections your storefront shows one long product list. Add a few above to group what you sell."
        />
      ) : (
        <Panel>
          <ul className="divide-y divide-line">
            {sections.map((section, index) => (
              <li key={section.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:flex-nowrap sm:px-5 sm:py-4">
                {/* Phones: name and status on top, then one row of 44px controls
                    (reorder on the left, edit/hide/delete on the right). From sm
                    the reorder arrows lead the row as a small column. */}
                <div className="order-2 flex shrink-0 gap-1 sm:order-none sm:flex-col sm:gap-0">
                  <button
                    type="button"
                    aria-label={`Move ${section.title} up`}
                    disabled={index === 0 || reorder.isPending}
                    onClick={() => move(index, -1)}
                    className="press grid size-11 place-items-center rounded-lg border border-line text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-30 sm:size-6 sm:rounded sm:border-0"
                  >
                    <ArrowUp className="size-4 sm:size-3.5" aria-hidden />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${section.title} down`}
                    disabled={index === sections.length - 1 || reorder.isPending}
                    onClick={() => move(index, 1)}
                    className="press grid size-11 place-items-center rounded-lg border border-line text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-30 sm:size-6 sm:rounded sm:border-0"
                  >
                    <ArrowDown className="size-4 sm:size-3.5" aria-hidden />
                  </button>
                </div>

                <div className="order-1 flex min-w-0 basis-full items-start gap-3 sm:order-none sm:basis-auto sm:flex-1 sm:items-center">
                <div className="min-w-0 flex-1">
                  {renamingId === section.id ? (
                    <form
                      className="flex flex-wrap gap-2 sm:flex-nowrap"
                      onSubmit={(event) => {
                        event.preventDefault();
                        update.mutate(
                          { id: section.id, title: renameValue.trim() },
                          {
                            onSuccess: () => {
                              toast.success("Section renamed");
                              setRenamingId(null);
                            },
                            onError: (e) => toast.error(e instanceof Error ? e.message : "We couldn't rename that section."),
                          },
                        );
                      }}
                    >
                      <input
                        className={`${inputClass} h-11 min-w-0 basis-full sm:h-9 sm:basis-auto`}
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        maxLength={80}
                        aria-label="Section name"
                        autoFocus
                      />
                      <Button type="submit" size="sm" className="h-11 flex-1 sm:h-9 sm:flex-none" disabled={update.isPending}>
                        Save
                      </Button>
                      <Button type="button" size="sm" variant="ghost" className="h-11 sm:h-9" onClick={() => setRenamingId(null)}>
                        Cancel
                      </Button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingId(section.id);
                        setRenameValue(section.title);
                      }}
                      aria-label={`Rename ${section.title}`}
                      className="press -my-1 min-h-11 max-w-full rounded-lg py-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                    >
                      <span className="block font-medium break-words">{section.title}</span>
                      <MetaList
                        className="flex text-xs text-muted"
                        items={[
                          `${section.productCount} product${section.productCount === 1 ? "" : "s"}`,
                          section.description || "Tap to rename",
                        ]}
                      />
                    </button>
                  )}
                </div>

                <Badge tone={section.isActive ? "success" : "neutral"} className="mt-1 shrink-0 sm:mt-0">{section.isActive ? "Visible" : "Hidden"}</Badge>
                </div>

                <div className="order-3 ml-auto flex shrink-0 items-center gap-1 sm:order-none sm:ml-0 sm:gap-3">
                <Button type="button" variant="outline" size="sm" className="h-11 sm:h-9" onClick={() => setEditing(section)} aria-label={`Edit ${section.title}`}>
                  <Pencil className="size-4" aria-hidden />
                  Edit
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-11 sm:h-9"
                  aria-label={`${section.isActive ? "Hide" : "Show"} ${section.title}`}
                  disabled={update.isPending}
                  onClick={() =>
                    update.mutate(
                      { id: section.id, isActive: !section.isActive },
                      {
                        onSuccess: () => toast.success(section.isActive ? "Section hidden" : "Section is now visible"),
                        onError: (e) => toast.error(e instanceof Error ? e.message : "We couldn't update that section."),
                      },
                    )
                  }
                >
                  {section.isActive ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                  {section.isActive ? "Hide" : "Show"}
                </Button>

                <Button type="button" variant="ghost" size="sm" className="size-11 px-0 text-danger sm:size-9" onClick={() => setDeleting(section)}>
                  <Trash2 className="size-4" aria-hidden />
                  <span className="sr-only">Delete {section.title}</span>
                </Button>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {editing && (
        <SectionEditor
          section={editing}
          onClose={() => setEditing(null)}
        />
      )}

      <ConfirmDialog
        open={deleting !== null}
        onCancel={() => setDeleting(null)}
        title={`Delete "${deleting?.title}"?`}
        description="The section disappears from your storefront. The products in it stay in your catalogue."
        confirmLabel="Delete section"
        pending={remove.isPending}
        onConfirm={() => {
          if (!deleting) return;
          remove.mutate(deleting.id, {
            onSuccess: () => toast.success("Section deleted"),
            onError: (e) => toast.error(e instanceof Error ? e.message : "We couldn't delete that section."),
            onSettled: () => setDeleting(null),
          });
        }}
      />
    </div>
  );
}
