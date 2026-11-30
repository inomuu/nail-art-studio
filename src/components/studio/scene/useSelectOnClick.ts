import type { ThreeEvent } from "@react-three/fiber";
import { useCallback } from "react";
import { useStudioStore } from "@/store";
import type { NailId } from "@/store/types";
import { CLICK_SLOP_PX } from "./layout";

/** Click / tap handler that selects a nail, ignoring the click that ends an orbit or rotate drag. */
export function useSelectOnClick(id: NailId) {
  return useCallback(
    (event: ThreeEvent<MouseEvent>) => {
      if (event.delta > CLICK_SLOP_PX) return;
      event.stopPropagation();
      useStudioStore.getState().selectNail(id);
    },
    [id],
  );
}
