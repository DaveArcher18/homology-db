"use client";

import { createFocusRecovery, definePrimitive } from "@ui-sdk/core";
import { createParts } from "@ui-sdk/react/primitive";

const searchField = definePrimitive({
  name: "atlas-search-field",
  state: () => ({ value: "" }),
  api: (context) => ({
    set: (value: string) => context.store.set({ value }),
    recovery: createFocusRecovery({ fallback: () => context.element("input") }),
  }),
  slots: (slot) => ({
    input: slot({
      attrs: (state) => ({ value: state.value }),
      on: {
        input: (event, { api }) => api.set((event.target as HTMLInputElement).value),
      },
    }),
    clear: slot({
      present: (state) => state.value !== "",
      attrs: () => ({ type: "button" as const, "aria-label": "Clear search" }),
      press: ({ api }) => api.set(""),
      bind: (element, part) => part.api.recovery.bind(element, part),
    }),
  }),
});

const parts = createParts(searchField, { input: "input", clear: "button" });

export function SearchField({
  value,
  onChange,
  placeholder = "Filter spaces",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="relative flex items-center">
      <parts.Root>
        <parts.Input
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
          placeholder={placeholder}
          className="h-10 w-full rounded-md border border-[var(--color-rule)] bg-white pl-3 pr-10 text-sm outline-none placeholder:text-slate-400 focus:border-[var(--color-accent)] focus:ring-2 focus:ring-[var(--color-accent)]/20"
        />
        <parts.Clear
          onClick={() => onChange("")}
          className="absolute right-1.5 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded text-lg leading-none text-slate-500 hover:bg-slate-100"
        >
          ×
        </parts.Clear>
      </parts.Root>
    </div>
  );
}
