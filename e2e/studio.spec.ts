import { expect, test, type Locator, type Page } from "@playwright/test";
import { SHAPE_IDS, SHAPE_LABELS } from "../src/lib/nail/types";
import "../src/lib/testHooks";

/** Console errors and uncaught exceptions of the current test; every test expects none. */
let problems: string[] = [];

test.beforeEach(({ page }) => {
  problems = [];
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

async function openStudio(page: Page) {
  await page.goto("/");
  await expect(page.getByTestId("stage")).toHaveAttribute("data-ready", "true", { timeout: 60_000 });
  await page.waitForFunction(() => window.__nailStudio?.geometrySignature(0) != null);
}

const signatures = (page: Page) =>
  page.evaluate(() => [0, 1, 2, 3, 4].map((id) => window.__nailStudio!.geometrySignature(id)!));

const camera = (page: Page) => page.evaluate(() => window.__nailStudio!.cameraPosition());

const distance = (a: number[], b: number[]) => Math.hypot(...a.map((value, i) => value - b[i]));

/** Distance of the camera from the world origin: shrinks when zooming in. */
const range = async (page: Page) => distance(await camera(page), [0, 0, 0]);

/** Waits until orbit damping has come to rest and returns the camera position. */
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

const card = (page: Page, label: string) =>
  page.getByRole("group", { name: "Nail shape library" }).getByRole("button", { name: label, exact: true });

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** A point of the stage with no nail and no overlay control on it. */
async function emptySpot(page: Page) {
  const box = (await page.getByTestId("stage").boundingBox())!;
  return { x: box.x + box.width * 0.12, y: box.y + box.height * 0.3 };
}

async function drag(page: Page, from: { x: number; y: number }, dx: number, dy: number, mouse: "left" | "right" = "left") {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down({ button: mouse });
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 8 });
  await page.mouse.up({ button: mouse });
}

/** How many clearly different colours a screenshot of an element holds. */
async function colourCount(page: Page, element: Locator) {
  const png = (await element.screenshot()).toString("base64");
  return page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const canvas = new OffscreenCanvas(image.width, image.height);
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, image.width, image.height).data;
    const colours = new Set<number>();
    for (let i = 0; i < pixels.length; i += 4) {
      colours.add(((pixels[i] >> 3) << 10) | ((pixels[i + 1] >> 3) << 5) | (pixels[i + 2] >> 3));
    }
    return colours.size;
  }, png);
}

test("loads cleanly and renders five nails on the stage", async ({ page }) => {
  await openStudio(page);
  await expect(page.getByTestId("stage").locator("canvas")).toBeVisible();
  const points = await page.evaluate(() => [0, 1, 2, 3, 4].map((id) => window.__nailStudio!.nailScreenPoint(id)!));
  for (let i = 1; i < points.length; i++) expect(points[i].x).toBeGreaterThan(points[i - 1].x + 40);

  // The pixels around a nail are polish, not the ivory background.
  const { x, y } = points[1];
  const png = (await page.screenshot({ clip: { x: x - 4, y: y - 4, width: 8, height: 8 } })).toString("base64");
  const [red, green, blue] = await page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
    context.drawImage(image, 0, 0);
    return [...context.getImageData(image.width / 2, image.height / 2, 1, 1).data];
  }, png);
  expect(red - green).toBeGreaterThan(25);
  expect(red - blue).toBeGreaterThan(30);
  expect(await colourCount(page, page.getByTestId("stage"))).toBeGreaterThan(60);

  for (const name of ["Back", "Layers", "Random", "Experiment / Preview", "Export", "More", "Clear"]) {
    await expect(button(page, name)).toBeVisible();
  }
  await expect(button(page, "Five-Finger Mode")).toHaveAttribute("aria-pressed", "true");
});

test("switching shape changes only the selected nail's geometry, with undo and redo", async ({ page }) => {
  await openStudio(page);
  const cards = page.getByRole("group", { name: "Nail shape library" }).getByRole("button");
  await expect(cards).toHaveCount(SHAPE_IDS.length);
  await expect(page.locator('[data-preview="3d"]')).toHaveCount(SHAPE_IDS.length);
  await expect(button(page, "Undo")).toBeDisabled();

  const initial = await signatures(page);
  const seen = new Set([initial[2]]);
  for (const shape of SHAPE_IDS.filter((id) => id !== "oval")) {
    const before = (await signatures(page))[2];
    await card(page, SHAPE_LABELS[shape]).click();
    await expect.poll(async () => (await signatures(page))[2]).not.toBe(before);
    expect(await page.evaluate(() => window.__nailStudio!.shapeOf(2))).toBe(shape);
    seen.add((await signatures(page))[2]);
  }
  expect(seen.size).toBe(SHAPE_IDS.length);
  const final = await signatures(page);
  expect([0, 1, 3, 4].map((id) => final[id])).toEqual([0, 1, 3, 4].map((id) => initial[id]));

  await button(page, "Undo").click();
  await expect.poll(() => page.evaluate(() => window.__nailStudio!.shapeOf(2))).toBe("flare");
  await button(page, "Redo").click();
  await expect.poll(async () => (await signatures(page))[2]).toBe(final[2]);
});

test("every slider updates the geometry live and one drag is one undo step", async ({ page }) => {
  await openStudio(page);
  const initial = (await signatures(page))[2];

  for (const name of ["Length", "Width", "Curvature", "Tip shape", "Thickness"]) {
    const before = (await signatures(page))[2];
    await page.getByRole("slider", { name }).press("ArrowRight");
    await expect.poll(async () => (await signatures(page))[2], name).not.toBe(before);
  }
  // Five edits, five steps, undone from the keyboard while a slider still has focus.
  for (let i = 0; i < 5; i++) await page.keyboard.press("Control+z");
  await expect.poll(async () => (await signatures(page))[2]).toBe(initial);
  await expect(button(page, "Undo")).toBeDisabled();
  for (let i = 0; i < 5; i++) await page.keyboard.press("Control+Shift+Z");
  await expect(button(page, "Redo")).toBeDisabled();
  for (let i = 0; i < 5; i++) await page.keyboard.press("Meta+z");
  await expect.poll(async () => (await signatures(page))[2]).toBe(initial);

  const slider = (await page.getByRole("slider", { name: "Length" }).boundingBox())!;
  const middle = { x: slider.x + slider.width * 0.4, y: slider.y + slider.height / 2 };
  await page.mouse.move(middle.x, middle.y);
  await page.mouse.down();
  await page.mouse.move(middle.x + slider.width * 0.2, middle.y, { steps: 6 });
  // Live: the nail has already changed while the pointer is still down.
  await expect.poll(async () => (await signatures(page))[2]).not.toBe(initial);
  await page.mouse.move(slider.x + slider.width - 2, middle.y, { steps: 6 });
  await page.mouse.up();
  await button(page, "Undo").click();
  await expect.poll(async () => (await signatures(page))[2]).toBe(initial);
  await expect(button(page, "Undo")).toBeDisabled();
});

test("apply to all copies the shape to five nails in one undo step", async ({ page }) => {
  await openStudio(page);
  const shapes = () => page.evaluate(() => [0, 1, 2, 3, 4].map((id) => window.__nailStudio!.shapeOf(id)));
  await card(page, "Stiletto").click();
  await button(page, "Apply to all").click();
  await expect.poll(shapes).toEqual(Array(5).fill("stiletto"));
  await expect.poll(async () => new Set(await signatures(page)).size).toBe(1);
  await button(page, "Undo").click();
  await expect.poll(shapes).toEqual(["oval", "oval", "stiletto", "oval", "oval"]);
});

test("tapping a nail selects it and edits go to it", async ({ page }) => {
  await openStudio(page);
  await expect(button(page, "Middle nail")).toHaveAttribute("aria-pressed", "true");
  const point = await page.evaluate(() => window.__nailStudio!.nailScreenPoint(0)!);
  await page.mouse.click(point.x, point.y);
  await expect(button(page, "Thumb nail")).toHaveAttribute("aria-pressed", "true");
  const before = await signatures(page);
  await card(page, "Square").click();
  await expect.poll(async () => (await signatures(page))[0]).not.toBe(before[0]);
  expect((await signatures(page)).slice(1)).toEqual(before.slice(1));
});

test("orbit, wheel zoom and pan move the camera, and reset restores it", async ({ page }) => {
  await openStudio(page);
  const home = await settledCamera(page);
  const spot = await emptySpot(page);
  const reset = async () => {
    await button(page, "Reset camera").click();
    await expect.poll(async () => distance(await camera(page), home)).toBeLessThan(0.01);
  };

  await drag(page, spot, 220, 30);
  expect(distance(await settledCamera(page), home)).toBeGreaterThan(1);
  await reset();

  const before = await range(page);
  await page.mouse.move(spot.x, spot.y);
  await page.mouse.wheel(0, -400);
  await expect.poll(() => range(page)).toBeLessThan(before - 0.5);
  await reset();

  await drag(page, spot, 180, 80, "right");
  expect(distance(await settledCamera(page), home)).toBeGreaterThan(0.3);
  await reset();
});

test("a nail rotates on its own while the camera stays put", async ({ page }) => {
  await openStudio(page);
  const home = await settledCamera(page);
  const rotation = (id: number) => page.evaluate((nail) => window.__nailStudio!.nailRotation(nail)!, id);
  const [selected, other] = [await rotation(2), await rotation(1)];
  await expect(button(page, "Reset nail rotation")).toBeDisabled();

  await button(page, "Rotate selected nail").click();
  await drag(page, await emptySpot(page), 150, 60);
  await expect.poll(async () => distance(await rotation(2), selected)).toBeGreaterThan(0.3);
  expect(await rotation(1)).toEqual(other);
  expect(distance(await settledCamera(page), home)).toBeLessThan(0.01);

  await button(page, "Reset nail rotation").click();
  await expect.poll(async () => distance(await rotation(2), selected)).toBeLessThan(0.001);
});

test("mode and tab switches keep the design", async ({ page }) => {
  await openStudio(page);
  await card(page, "Coffin / Ballerina").click();
  const designed = await signatures(page);

  await button(page, "Single-Nail Mode").click();
  await expect.poll(() => page.evaluate(() => window.__nailStudio!.nailScreenPoint(0))).toBeNull();
  expect(await page.evaluate(() => window.__nailStudio!.nailScreenPoint(2))).not.toBeNull();
  await button(page, "Ring nail").click();
  await expect.poll(() => page.evaluate(() => window.__nailStudio!.nailScreenPoint(3))).not.toBeNull();
  await button(page, "Five-Finger Mode").click();
  await expect.poll(() => page.evaluate(() => window.__nailStudio!.nailScreenPoint(0))).not.toBeNull();
  expect(await signatures(page)).toEqual(designed);

  const tabs = page.getByRole("tab");
  await expect(tabs).toHaveText(["Nail Shapes", "Colors", "Brushes", "Patterns", "Decorations", "Textures", "Materials"]);
  for (const name of await tabs.allTextContents()) {
    await page.getByRole("tab", { name }).click();
    await expect(page.getByRole("tab", { name })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tabpanel", { name })).toBeVisible();
  }
  // Arrow keys wrap from the last tab back to the first.
  await page.getByRole("tab", { name: "Materials" }).press("ArrowRight");
  await expect(card(page, "Oval")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Middle nail").click();
  await expect(card(page, "Coffin / Ballerina")).toHaveAttribute("aria-pressed", "true");
  expect(await signatures(page)).toEqual(designed);
});

test("the background selector changes the stage background", async ({ page }) => {
  await openStudio(page);
  const main = page.getByRole("main");
  await button(page, "Background").click();
  const swatches = page.getByRole("group", { name: "Backgrounds" }).getByRole("button");
  await expect(swatches).toHaveCount(7);
  await button(page, "Lavender").click();
  await expect(main).toHaveAttribute("data-background", "lavender");
  await button(page, "Lavender").press("Escape");
  await expect(swatches).toHaveCount(0);
});

test.describe("tablet", () => {
  test.use({ viewport: { width: 820, height: 1180 }, hasTouch: true });

  test("keeps Five-Finger Mode and can fold the tool panel to enlarge the stage", async ({ page }) => {
    await openStudio(page);
    await expect(button(page, "Five-Finger Mode")).toHaveAttribute("aria-pressed", "true");
    const height = async () => (await page.getByTestId("stage").boundingBox())!.height;
    const open = await height();
    await button(page, "Hide tool panel").click();
    await expect(page.getByRole("tabpanel")).toBeHidden();
    await expect.poll(height).toBeGreaterThan(open + 150);
    await page.getByRole("tab", { name: "Colors" }).click();
    await expect(page.getByRole("tabpanel")).toBeVisible();
  });
});

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("defaults to Single-Nail Mode with a full-width stage and bottom navigation", async ({ page }) => {
    await openStudio(page);
    await expect(button(page, "Single-Nail Mode")).toHaveAttribute("aria-pressed", "true");
    const stage = (await page.getByTestId("stage").boundingBox())!;
    expect(stage.width).toBe(390);
    const tabs = (await page.getByRole("tablist").boundingBox())!;
    const panel = (await page.getByRole("tabpanel").boundingBox())!;
    expect(tabs.y).toBeGreaterThan(panel.y + panel.height - 1);
    // The categories overflow sideways, so they can be swiped.
    expect(await page.getByRole("tablist").evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    // Nothing pushes the page wider than the screen.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    for (const name of ["Back", "More", "Reset camera", "Undo", "Clear"]) {
      await expect(button(page, name)).toBeInViewport({ ratio: 1 });
    }
  });

  test("pinching zooms the camera", async ({ page }) => {
    await openStudio(page);
    await settledCamera(page);
    const before = await range(page);
    const box = (await page.getByTestId("stage").boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height * 0.4];
    const session = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", spread?: number) =>
      session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints:
          spread === undefined
            ? []
            : [
                { x: x - spread, y, id: 1 },
                { x: x + spread, y, id: 2 },
              ],
      });
    await touch("touchStart", 40);
    for (let spread = 55; spread <= 130; spread += 15) await touch("touchMove", spread);
    await touch("touchEnd");
    await expect.poll(() => range(page)).toBeLessThan(before - 0.5);
  });
});

test("shows a friendly error when WebGL is unavailable", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.startsWith("webgl") ? null : Reflect.apply(original, this, [type, ...rest]);
    } as typeof original;
  });
  await page.goto("/");
  await expect(page.getByTestId("stage-error")).toContainText("The 3D view could not start");
  await expect(button(page, "Reload")).toBeVisible();
  // The shape cards fall back to their flat outlines.
  await expect(page.locator('[data-preview="outline"]')).toHaveCount(SHAPE_IDS.length);
});

test.describe("lost graphics context", () => {
  // Returns the extension so the test can lose, and later restore, the stage's own context.
  const loseContext = (page: Page) =>
    page.getByTestId("stage").locator("canvas").evaluateHandle((canvas: HTMLCanvasElement) => {
      const extension = canvas.getContext("webgl2")!.getExtension("WEBGL_lose_context")!;
      extension.loseContext();
      return extension;
    });

  test("recovers when the context comes back, keeping the design", async ({ page }) => {
    await openStudio(page);
    await card(page, "Stiletto").click();
    await expect.poll(() => page.evaluate(() => window.__nailStudio!.shapeOf(2))).toBe("stiletto");
    const designed = await signatures(page);

    const extension = await loseContext(page);
    await expect(page.getByTestId("stage-loading")).toContainText("Restoring the view");
    await extension.evaluate((lost) => lost.restoreContext());
    await expect(page.getByTestId("stage-loading")).toHaveCount(0);
    await expect(page.getByTestId("stage-error")).toHaveCount(0);
    expect(await signatures(page)).toEqual(designed);
    await expect.poll(() => colourCount(page, page.getByTestId("stage"))).toBeGreaterThan(60);
  });

  test("shows an error with a reload button when the context stays lost", async ({ page }) => {
    await openStudio(page);
    await loseContext(page);
    await expect(page.getByTestId("stage-error")).toContainText("The 3D view stopped", { timeout: 15_000 });
    await expect(button(page, "Reload")).toBeVisible();
  });
});
