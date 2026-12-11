import type { TabId } from "@/store/types";
import { TAB_LABELS } from "../ui";
import { PLACEHOLDER_ITEMS } from "./placeholders";

/** Preview of what a later slice puts in this tab. The cards are inert. */
export function PlaceholderTab({ tab }: { tab: Exclude<TabId, "shapes" | "brushes"> }) {
  return (
    <div>
      <p className="mb-2 text-xs text-ink-soft">{TAB_LABELS[tab]}: coming soon.</p>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-2">
        {PLACEHOLDER_ITEMS[tab].map((name) => (
          <li
            key={name}
            className="flex flex-col items-center gap-2 rounded-2xl border border-sand bg-cream p-3 text-center text-xs text-ink-soft shadow-soft"
          >
            <span aria-hidden="true" className="size-9 rounded-full border border-sand bg-mist" />
            {name}
          </li>
        ))}
      </ul>
    </div>
  );
}
