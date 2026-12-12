"use client";

import { memo, useEffect, useLayoutEffect, useMemo } from "react";
import type { Accessory } from "@/lib/decor/accessories";
import { buildAccessory, disposeAccessory, setAccessoryColor } from "@/lib/decor/meshes";
import { accessoryPose } from "@/lib/decor/placement";
import type { NailParams, ShapeId } from "@/lib/nail/types";
import { useStudioStore } from "@/store";
import type { NailId } from "@/store/types";

const noRaycast = () => undefined;

const PlacedAccessory = memo(function PlacedAccessory({
  nailId,
  shape,
  params,
  item,
}: {
  nailId: NailId;
  shape: ShapeId;
  params: NailParams;
  item: Accessory;
}) {
  const group = useMemo(() => buildAccessory(item.type, "#ffffff"), [item.type]);
  useLayoutEffect(() => setAccessoryColor(group, item.color), [group, item.color]);
  useEffect(() => () => disposeAccessory(group), [group]);
  const selected = useStudioStore(
    (s) => s.activeTab === "decorations" && s.selectedDecoration?.nailId === nailId && s.selectedDecoration.id === item.id,
  );
  // Recomputed from the UV whenever the nail's shape or sizing changes: the accessory stays attached.
  const pose = useMemo(
    () => accessoryPose(shape, params, item),
    [shape, params, item],
  );

  return (
    <group position={pose.position} quaternion={pose.quaternion} scale={pose.scale} userData={{ decorId: item.id, nailId }}>
      <primitive object={group} />
      {selected && (
        <mesh raycast={noRaycast} renderOrder={5}>
          <torusGeometry args={[0.15, 0.007, 8, 48]} />
          <meshBasicMaterial color="#5f7f9e" depthTest={false} transparent opacity={0.9} />
        </mesh>
      )}
    </group>
  );
});

/** The accessories of one nail, children of its mesh so they share its frame. */
export const Accessories = memo(function Accessories({
  nailId,
  shape,
  params,
}: {
  nailId: NailId;
  shape: ShapeId;
  params: NailParams;
}) {
  const list = useStudioStore((s) => s.decorations[nailId]);
  return (
    <>
      {list.map((item) => (
        <PlacedAccessory key={item.id} nailId={nailId} shape={shape} params={params} item={item} />
      ))}
    </>
  );
});
