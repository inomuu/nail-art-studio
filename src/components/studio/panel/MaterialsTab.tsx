import { FINISH_IDS, FINISH_LABELS, type FinishId } from "@/lib/material/finishes";
import { useStudioStore } from "@/store";
import { NAIL_NAMES } from "../ui";
import { PreviewCard } from "./PreviewCard";

/** Flat stand-in until the 3D preview is drawn (or when WebGL is missing). */
const FALLBACK: Record<FinishId, string> = {
  glossy: "radial-gradient(circle at 35% 30%, #fff 0 12%, #e49aae 40%)",
  matte: "#e0a3b3",
  jelly: "radial-gradient(circle at 35% 30%, #fff8 0 12%, #e4607f99 60%)",
  transparent: "radial-gradient(circle at 35% 30%, #fff 0 12%, #e49aae44 60%)",
  pearl: "radial-gradient(circle at 35% 30%, #fff 0 14%, #f3d9e6 45%, #cfe3f2)",
  metallic: "linear-gradient(135deg, #f1d3dc, #b57a8a 60%, #e6b9c4)",
  chrome: "linear-gradient(135deg, #fff, #8a93a0 45%, #e8edf3 70%, #6d7480)",
  holographic: "conic-gradient(#f7a8d8, #a8d8f7, #b6f7c8, #f7efa8, #f7a8d8)",
  glitter: "radial-gradient(circle at 30% 30%, #fff 0 6%, #e49aae 8% 30%, #f5d0a0 32% 50%, #e49aae 52%)",
};

function FinishCard({ finish, order }: { finish: FinishId; order: number }) {
  const selected = useStudioStore((s) => s.nails[s.selectedNailId].finish === finish);
  return (
    <PreviewCard
      previewKey={`finish:${finish}`}
      order={order}
      label={FINISH_LABELS[finish]}
      selected={selected}
      fallback={<span className="size-11 rounded-full" style={{ background: FALLBACK[finish] }} />}
      onSelect={() => {
        const state = useStudioStore.getState();
        state.setFinish(state.selectedNailId, finish);
      }}
    />
  );
}

export function MaterialsTab() {
  const nailId = useStudioStore((s) => s.selectedNailId);
  const finish = useStudioStore((s) => s.nails[s.selectedNailId].finish);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-ink" aria-live="polite">
          {NAIL_NAMES[nailId]} nail · {FINISH_LABELS[finish]}
        </p>
        <button
          type="button"
          title="Give all five nails this finish"
          onClick={() => {
            const state = useStudioStore.getState();
            state.setFinishAll(state.nails[state.selectedNailId].finish);
          }}
          className="h-9 shrink-0 rounded-full border border-sky bg-mist px-3 text-xs text-ink hover:bg-sky/40 focus-visible:outline-2 focus-visible:outline-sky-deep"
        >
          Apply to all
        </button>
      </div>
      <div
        role="group"
        aria-label="Polish finishes"
        className="flex snap-x gap-2 overflow-x-auto p-0.5 pb-2 lg:grid lg:grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] lg:overflow-visible"
      >
        {FINISH_IDS.map((id, order) => (
          <FinishCard key={id} finish={id} order={order} />
        ))}
      </div>
    </div>
  );
}
