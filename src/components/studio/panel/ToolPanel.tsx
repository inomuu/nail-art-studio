import type { KeyboardEvent } from "react";
import { useStudioStore } from "@/store";
import { TAB_IDS, type TabId } from "@/store/types";
import { Icon } from "../icons";
import { BrushesTab } from "./BrushesTab";
import { ColorsTab } from "./ColorsTab";
import { DecorationsTab } from "./DecorationsTab";
import { MaterialsTab } from "./MaterialsTab";
import { TAB_LABELS } from "../ui";
import { PlaceholderTab } from "./PlaceholderTab";
import { isPlaceholderTab } from "./placeholders";
import { ShapesTab } from "./ShapesTab";

const tabElementId = (id: TabId) => `tool-tab-${id}`;
const PANEL_ID = "tool-panel";

/** Arrow keys, Home and End move between tabs, as in the ARIA tabs pattern. */
function onTabKey(event: KeyboardEvent, current: TabId) {
  const index = TAB_IDS.indexOf(current);
  const targets: Record<string, number> = {
    ArrowRight: (index + 1) % TAB_IDS.length,
    ArrowLeft: (index - 1 + TAB_IDS.length) % TAB_IDS.length,
    Home: 0,
    End: TAB_IDS.length - 1,
  };
  const target = targets[event.key];
  if (target === undefined) return;
  event.preventDefault();
  const next = TAB_IDS[target];
  useStudioStore.getState().setActiveTab(next);
  document.getElementById(tabElementId(next))?.focus();
}

function ActiveTab({ tab }: { tab: TabId }) {
  if (tab === "shapes") return <ShapesTab />;
  if (tab === "brushes") return <BrushesTab />;
  if (tab === "colors") return <ColorsTab />;
  if (tab === "materials") return <MaterialsTab />;
  if (tab === "decorations") return <DecorationsTab />;
  return isPlaceholderTab(tab) ? <PlaceholderTab tab={tab} /> : null;
}

/**
 * Tool library under the stage. Phones get the tabs as a swipeable bottom navigation; below the
 * desktop width the content can be folded away to give the nails more room.
 */
export function ToolPanel() {
  const activeTab = useStudioStore((s) => s.activeTab);
  const collapsed = useStudioStore((s) => s.panelCollapsed);

  return (
    <section
      aria-label="Tools"
      className="flex shrink-0 flex-col border-t border-sand bg-cream pb-[env(safe-area-inset-bottom)] max-sm:flex-col-reverse"
    >
      <div className="flex items-center border-sand px-1 max-sm:border-t sm:border-b sm:px-3">
        <div
          role="tablist"
          aria-label="Tool categories"
          className="flex min-w-0 flex-1 snap-x gap-1 overflow-x-auto py-1.5 [scrollbar-width:none]"
        >
          {TAB_IDS.map((id) => (
            <button
              key={id}
              id={tabElementId(id)}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              aria-controls={PANEL_ID}
              tabIndex={activeTab === id ? 0 : -1}
              onClick={() => {
                const state = useStudioStore.getState();
                state.setActiveTab(id);
                state.setPanelCollapsed(false);
              }}
              onKeyDown={(event) => onTabKey(event, id)}
              className="h-10 shrink-0 snap-start rounded-full px-3.5 text-xs tracking-wide whitespace-nowrap text-ink-soft hover:bg-mist focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-deep aria-selected:bg-mist aria-selected:font-medium aria-selected:text-ink"
            >
              {TAB_LABELS[id]}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-label={collapsed ? "Show tool panel" : "Hide tool panel"}
          aria-expanded={!collapsed}
          aria-controls={PANEL_ID}
          onClick={() => useStudioStore.getState().setPanelCollapsed(!collapsed)}
          className="grid size-10 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-mist focus-visible:outline-2 focus-visible:outline-sky-deep lg:hidden"
        >
          <Icon name="collapse" className={`size-5 ${collapsed ? "rotate-180" : ""}`} />
        </button>
      </div>
      <div
        id={PANEL_ID}
        role="tabpanel"
        aria-labelledby={tabElementId(activeTab)}
        // The desktop layout has room for both, so folding only applies below it.
        className={`h-[34dvh] max-h-80 overflow-y-auto overscroll-contain p-3 md:h-60 md:max-h-[34dvh] ${collapsed ? "max-lg:hidden" : ""}`}
      >
        <ActiveTab tab={activeTab} />
      </div>
    </section>
  );
}
