import { expect, test, type Page } from "@playwright/test";
import "../src/lib/testHooks";

// Software WebGL is slow: a long scenario can take minutes on a busy machine.
test.describe.configure({ timeout: 240_000 });

/** Console errors and uncaught exceptions of the current test; every test expects none. */
let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = [];
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));
  await page.goto("/");
  await expect(page.getByTestId("stage")).toHaveAttribute("data-ready", "true", { timeout: 60_000 });
  await page.waitForFunction(() => window.__nailStudio?.geometrySignature(0) != null);
  await page.getByRole("tab", { name: "Brushes" }).click();
  await settledCamera(page);
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

type Spot = { x: number; y: number };

const INK = [31, 27, 29];

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

const camera = (page: Page) => page.evaluate(() => window.__nailStudio!.cameraPosition());

const distance = (a: number[], b: number[]) => Math.hypot(...a.map((value, i) => value - b[i]));

async function settledCamera(page: Page) {
  let previous = await camera(page);
  await expect
    .poll(async () => {
      await page.waitForTimeout(250);
      const next = await camera(page);
      const moved = distance(previous, next);
      previous = next;
      return moved;
    })
    .toBeLessThan(0.002);
  return previous;
}

const signature = (page: Page, id: number) => page.evaluate((n) => window.__nailStudio!.paintSignature(n), id);

const signatures = (page: Page) => Promise.all([0, 1, 2, 3, 4].map((id) => signature(page, id)));

const nailPoint = (page: Page, id: number) => page.evaluate((n) => window.__nailStudio!.nailScreenPoint(n)!, id);

const surfaceAt = (page: Page, spot: Spot) =>
  page.evaluate(({ x, y }) => window.__nailStudio!.surfaceAt(x, y), spot);

const colorAt = (page: Page, id: number, u: number, v: number) =>
  page.evaluate(([n, a, b]) => window.__nailStudio!.paintColorAt(n, a, b), [id, u, v]);

/** Waits until the texture shows something other than `previous`, and returns it. */
async function changedSignature(page: Page, id: number, previous: string) {
  await expect.poll(() => signature(page, id)).not.toBe(previous);
  return signature(page, id);
}

async function stroke(page: Page, from: Spot, dx = 0, dy = 50) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 6 });
  await page.mouse.up();
}

async function useDot(page: Page) {
  await page.getByRole("group", { name: "Brush library" }).getByRole("button", { name: "Dotting tool" }).click();
  await button(page, "Ink black").click();
}

/** A point of the stage with no nail and no overlay control on it. */
async function emptySpot(page: Page) {
  const box = (await page.getByTestId("stage").boundingBox())!;
  return { x: box.x + box.width * 0.1, y: box.y + box.height * 0.45 };
}

/** Clicks a dot and checks the ink is in the texture exactly where the ray through the pointer hits. */
async function dotLandsUnder(page: Page, spot: Spot) {
  const hit = (await surfaceAt(page, spot))!;
  expect(hit).not.toBeNull();
  const bare = await colorAt(page, hit.nailId, hit.u, hit.v);
  expect(distance(bare, INK)).toBeGreaterThan(100);
  await page.mouse.click(spot.x, spot.y);
  await expect.poll(async () => distance(await colorAt(page, hit.nailId, hit.u, hit.v), INK)).toBeLessThan(12);
  return hit;
}

test("a drag on the selected nail changes its paint texture, and can be undone", async ({ page }) => {
  await button(page, "Middle nail").click();
  await settledCamera(page);
  const blank = await signatures(page);
  const view = await camera(page);
  const middle = await nailPoint(page, 2);

  await stroke(page, { x: middle.x - 10, y: middle.y - 30 }, 20, 60);
  const painted = await changedSignature(page, 2, blank[2]);
  expect((await signatures(page)).filter((s, id) => id !== 2)).toEqual(blank.filter((_, id) => id !== 2));
  expect(distance(await camera(page), view)).toBeLessThan(0.002);

  await button(page, "Undo").click();
  await expect.poll(() => signature(page, 2)).toBe(blank[2]);
  await button(page, "Redo").click();
  await expect.poll(() => signature(page, 2)).toBe(painted);
});

test("paint lands under the pointer on the curved surface from different camera angles", async ({ page }) => {
  await useDot(page);
  const first = await nailPoint(page, 2);
  const front = await dotLandsUnder(page, { x: first.x + 14, y: first.y - 30 });
  expect(front.nailId).toBe(2);

  // A drag beside the nails still turns the camera, and paints nothing.
  const painted = await signatures(page);
  const view = await camera(page);
  await stroke(page, await emptySpot(page), 110, 30);
  expect(distance(await settledCamera(page), view)).toBeGreaterThan(0.5);
  expect(await signatures(page)).toEqual(painted);

  const turned = await nailPoint(page, 2);
  await dotLandsUnder(page, { x: turned.x - 8, y: turned.y + 20 });
  // The first dot stayed where it was on the nail.
  expect(distance(await colorAt(page, 2, front.u, front.v), INK)).toBeLessThan(12);
});

test("a drag that runs off the nail neither turns the camera nor paints the neighbours", async ({ page }) => {
  const blank = await signatures(page);
  const view = await camera(page);
  const middle = await nailPoint(page, 2);
  const next = await nailPoint(page, 3);
  await stroke(page, middle, next.x - middle.x, 0);
  await changedSignature(page, 2, blank[2]);
  expect(await signature(page, 3)).toBe(blank[3]);
  expect(distance(await camera(page), view)).toBeLessThan(0.002);
});

test("a burst of pointer moves uploads the texture once", async ({ page }) => {
  const spot = await nailPoint(page, 2);
  await page.mouse.move(spot.x, spot.y);
  await page.waitForTimeout(300);
  const blank = await signature(page, 2);
  const uploads = await page.evaluate(async ({ x, y }) => {
    const canvas = document.querySelector('[data-testid="stage"] canvas')!;
    const fire = (type: string, dy: number, buttons: number) =>
      canvas.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          pointerId: 1,
          pointerType: "mouse",
          isPrimary: true,
          button: type === "pointermove" ? -1 : 0,
          buttons,
          clientX: x,
          clientY: y + dy,
        }),
      );
    const before = window.__nailStudio!.textureUploads(2);
    fire("pointerdown", -30, 1);
    for (let i = 0; i < 60; i++) fire("pointermove", -30 + i, 1);
    fire("pointerup", 30, 0);
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
    return window.__nailStudio!.textureUploads(2) - before;
  }, spot);
  expect(uploads).toBe(1);
  expect(await signature(page, 2)).not.toBe(blank);
});

test("paint survives camera moves, mode switches and shape changes", async ({ page }) => {
  await useDot(page);
  const spot = await nailPoint(page, 2);
  const hit = await dotLandsUnder(page, spot);
  const painted = await signature(page, 2);

  await stroke(page, await emptySpot(page), 90, 0);
  await button(page, "Single-Nail Mode").click();
  await settledCamera(page);
  expect(await signature(page, 2)).toBe(painted);
  await button(page, "Five-Finger Mode").click();
  await settledCamera(page);

  await page.getByRole("tab", { name: "Nail Shapes" }).click();
  const geometry = () => page.evaluate(() => window.__nailStudio!.geometrySignature(2));
  const before = await geometry();
  await page.getByRole("group", { name: "Nail shape library" }).getByRole("button", { name: "Square", exact: true }).click();
  await expect.poll(geometry).not.toBe(before);
  await page.getByRole("slider", { name: "Length" }).fill("3");
  await page.waitForTimeout(300);
  expect(distance(await colorAt(page, 2, hit.u, hit.v), INK)).toBeLessThan(12);

  // Outside the painting tabs a drag on a nail turns the camera, as before.
  const reshaped = await signature(page, 2);
  const view = await settledCamera(page);
  await stroke(page, await nailPoint(page, 2), 90, 0);
  expect(distance(await settledCamera(page), view)).toBeGreaterThan(0.3);
  expect(await signature(page, 2)).toBe(reshaped);
});

test("layers can be added, painted, hidden, faded, reordered and deleted", async ({ page }) => {
  await button(page, "Middle nail").click();
  await settledCamera(page);
  const spot = await nailPoint(page, 2);
  const blank = await signature(page, 2);

  await button(page, "Layers").click();
  const panel = page.getByRole("dialog", { name: "Layers" });
  await expect(panel).toContainText("Middle nail");
  await expect(panel.getByRole("button", { name: "Delete Layer 1" })).toBeDisabled();
  await panel.getByRole("button", { name: "Add layer" }).click();
  await expect(panel.getByRole("button", { name: "Layer 2", exact: true })).toHaveAttribute("aria-pressed", "true");

  await stroke(page, spot);
  const painted = await changedSignature(page, 2, blank);

  await panel.getByRole("button", { name: "Hide Layer 2" }).click();
  await expect.poll(() => signature(page, 2)).toBe(blank);
  await expect(page.getByText("Layer 2 of the middle nail is hidden")).toBeVisible();
  await panel.getByRole("button", { name: "Show Layer 2" }).click();
  await expect.poll(() => signature(page, 2)).toBe(painted);

  await panel.getByRole("slider", { name: "Layer opacity" }).fill("0");
  await expect.poll(() => signature(page, 2)).toBe(blank);
  await panel.getByRole("slider", { name: "Layer opacity" }).fill("100");
  await expect.poll(() => signature(page, 2)).toBe(painted);

  await panel.getByRole("button", { name: "Move Layer 2 down" }).click();
  await expect(panel.getByRole("listitem")).toHaveText(["Layer 1", "Layer 2"]);

  await panel.getByRole("button", { name: "Delete Layer 2" }).click();
  await expect.poll(() => signature(page, 2)).toBe(blank);
  await button(page, "Undo").click();
  await expect.poll(() => signature(page, 2)).toBe(painted);

  await panel.getByRole("button", { name: "Close layers" }).click();
  await expect(panel).toBeHidden();
});

test("clearing one nail or the whole design asks first", async ({ page }) => {
  const blank = await signatures(page);
  await stroke(page, await nailPoint(page, 1));
  await changedSignature(page, 1, blank[1]);
  await stroke(page, await nailPoint(page, 2));
  await changedSignature(page, 2, blank[2]);
  const painted = await signatures(page);
  const dialog = page.getByRole("dialog", { name: /^Clear .*\?$/ });
  const ask = async (item: string) => {
    await button(page, "Clear").first().click();
    await button(page, item).click();
    await expect(dialog).toBeVisible();
  };

  await ask("Clear middle nail…");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await ask("Clear all nails…");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect(await signatures(page)).toEqual(painted);

  await ask("Clear middle nail…");
  await dialog.getByRole("button", { name: "Clear" }).click();
  await expect.poll(() => signatures(page)).toEqual([...painted.slice(0, 2), blank[2], ...painted.slice(3)]);

  await ask("Clear all nails…");
  await dialog.getByRole("button", { name: "Clear" }).click();
  await expect.poll(() => signatures(page)).toEqual(blank);
  await button(page, "Undo").click();
  await button(page, "Undo").click();
  await expect.poll(() => signatures(page)).toEqual(painted);
});

test("the brush controls change what gets painted", async ({ page }) => {
  await useDot(page);
  await expect(page.getByRole("slider", { name: "Spacing" })).toBeDisabled();
  await expect(page.getByRole("slider", { name: "Smoothness" })).toBeDisabled();
  const spot = await nailPoint(page, 2);
  const beside = (await surfaceAt(page, { x: spot.x + 15, y: spot.y }))!;
  await page.mouse.click(spot.x, spot.y);
  await page.waitForTimeout(300);
  expect(distance(await colorAt(page, 2, beside.u, beside.v), INK)).toBeGreaterThan(100);

  await page.getByRole("slider", { name: "Brush size" }).fill("0.6");
  await page.mouse.click(spot.x, spot.y);
  await expect.poll(async () => distance(await colorAt(page, 2, beside.u, beside.v), INK)).toBeLessThan(12);

  await page.getByRole("slider", { name: "Opacity" }).fill("0.5");
  const other = await nailPoint(page, 3);
  const hit = (await surfaceAt(page, other))!;
  const bare = await colorAt(page, 3, hit.u, hit.v);
  await page.mouse.click(other.x, other.y);
  const half = bare.map((c, i) => (c + INK[i]) / 2);
  await expect.poll(async () => distance(await colorAt(page, 3, hit.u, hit.v), half)).toBeLessThan(15);
});

test.describe("touch", () => {
  test.use({ hasTouch: true });

  async function touches(page: Page) {
    const client = await page.context().newCDPSession(page);
    return (type: "touchStart" | "touchMove" | "touchEnd", ...points: Spot[]) =>
      client.send("Input.dispatchTouchEvent", { type, touchPoints: points.map((p, id) => ({ ...p, id })) });
  }

  test("one finger paints without moving the camera", async ({ page }) => {
    const touch = await touches(page);
    const blank = await signature(page, 2);
    const view = await camera(page);
    const spot = await nailPoint(page, 2);
    await touch("touchStart", { x: spot.x, y: spot.y - 30 });
    for (let i = 1; i <= 6; i++) await touch("touchMove", { x: spot.x, y: spot.y - 30 + i * 10 });
    await touch("touchEnd");
    await changedSignature(page, 2, blank);
    expect(distance(await camera(page), view)).toBeLessThan(0.002);
  });

  test("a second finger turns the touch into a pinch zoom and leaves no mark", async ({ page }) => {
    const touch = await touches(page);
    const blank = await signatures(page);
    const range = async () => distance(await camera(page), [0, 0, 0]);
    const before = await range();
    const spot = await nailPoint(page, 2);
    const other = await emptySpot(page);
    await touch("touchStart", spot);
    await touch("touchStart", spot, other);
    for (let i = 1; i <= 8; i++) {
      await touch("touchMove", { x: spot.x + i * 12, y: spot.y }, { x: other.x - i * 6, y: other.y });
    }
    await touch("touchEnd");
    await settledCamera(page);
    expect(await range()).toBeLessThan(before - 0.3);
    expect(await signatures(page)).toEqual(blank);
    await expect(button(page, "Undo")).toBeDisabled();
  });
});
