import { expect, test, type Page } from "@playwright/test";
import "../src/lib/testHooks";

// Software WebGL is slow: a long scenario can take minutes on a busy machine.
test.describe.configure({ timeout: 240_000 });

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
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const tab = (page: Page, name: string) => page.getByRole("tab", { name }).click();
const finish = (page: Page, id: number) => page.evaluate((n) => window.__nailStudio!.finishOf(n), id);
const accessories = (page: Page, id: number) => page.evaluate((n) => window.__nailStudio!.accessories(n), id);

test("colours: HEX input, recents and favourites that survive a reload", async ({ page }) => {
  await tab(page, "Colors");
  const collections = page.getByRole("group", { name: "Colour collections" });
  for (const name of ["Nude Collection", "Pastel Collection", "Korean Nail Colors", "Japanese Nail Colors", "Jelly Colors", "Chrome Colors", "Glitter Colors", "Dark & Gothic Colors"]) {
    await expect(collections.getByRole("region", { name })).toBeVisible();
  }
  const hex = page.getByLabel("HEX colour");
  await hex.fill("#12ab9f");
  await hex.press("Enter");
  await expect(hex).toHaveValue("#12ab9f");
  await expect(page.getByRole("region", { name: "Recent colours" }).getByRole("button", { name: "Recent #12ab9f" })).toBeVisible();
  await button(page, "☆ Add to favourites").click();
  await expect(page.getByRole("region", { name: "Favourite colours" }).getByRole("button", { name: "Favourite #12ab9f" })).toBeVisible();

  await page.reload();
  await expect(page.getByTestId("stage")).toHaveAttribute("data-ready", "true", { timeout: 60_000 });
  await tab(page, "Colors");
  await expect(page.getByRole("region", { name: "Favourite colours" }).getByRole("button", { name: "Favourite #12ab9f" })).toBeVisible();
});

test("finishes change the 3D material per nail, and undo covers them", async ({ page }) => {
  await tab(page, "Materials");
  const library = page.getByRole("group", { name: "Polish finishes" });
  await expect(library.getByRole("button")).toHaveCount(9);
  const glossy = (await finish(page, 2))!;

  await button(page, "Middle nail").click();
  await library.getByRole("button", { name: "Matte" }).click();
  await expect.poll(async () => (await finish(page, 2))!.roughness).toBeGreaterThan(glossy.roughness + 0.2);
  expect((await finish(page, 1))!.roughness).toBeCloseTo(glossy.roughness, 5);

  await library.getByRole("button", { name: "Chrome" }).click();
  await expect.poll(async () => (await finish(page, 2))!.metalness).toBeGreaterThan(0.7);
  await library.getByRole("button", { name: "Jelly" }).click();
  await expect.poll(async () => (await finish(page, 2))!.opacity).toBeLessThan(1);
  await library.getByRole("button", { name: "Glitter" }).click();
  await expect.poll(async () => (await finish(page, 2))!.sparkle).toBe(true);

  await button(page, "Undo").click();
  await expect.poll(async () => (await finish(page, 2))!.opacity).toBeLessThan(1);
  await button(page, "Undo").click();
  await expect.poll(async () => (await finish(page, 2))!.metalness).toBeGreaterThan(0.7);

  await button(page, "Apply to all").click();
  for (const id of [0, 1, 3, 4]) await expect.poll(async () => (await finish(page, id))!.metalness).toBeGreaterThan(0.7);
});

test("background and lighting come from the canvas selector and the More menu", async ({ page }) => {
  const main = page.getByRole("main");
  await button(page, "Background").click();
  await button(page, "Pastel pink").click();
  await expect(main).toHaveAttribute("data-background", "pink");
  await page.getByRole("group", { name: "Lighting", exact: true }).getByRole("button", { name: "Warm", exact: true }).click();
  await expect(main).toHaveAttribute("data-lighting", "warm");
  await button(page, "Background").press("Escape");

  await button(page, "More").click();
  const more = page.getByRole("group", { name: "More settings" });
  await more.getByRole("button", { name: "Transparent", exact: true }).click();
  await expect(main).toHaveAttribute("data-background", "transparent");
  await more.getByRole("button", { name: "Cool", exact: true }).click();
  await expect(main).toHaveAttribute("data-lighting", "cool");
  await expect(more.getByRole("group", { name: "Lighting", exact: true }).getByRole("button")).toHaveCount(4);
});

test("accessories: drag onto a nail, edit, follow shape changes, undo", async ({ page }) => {
  await tab(page, "Decorations");
  const library = page.getByRole("group", { name: "Accessory library" });
  await expect(library.getByRole("button")).toHaveCount(7);
  await button(page, "Middle nail").click();

  const stage = page.getByTestId("stage");
  const target = await page.evaluate(() => window.__nailStudio!.nailScreenPoint(2)!);
  const box = (await stage.boundingBox())!;
  await library.getByRole("button", { name: "Rhinestone" }).dragTo(stage, {
    targetPosition: { x: target.x - box.x, y: target.y - box.y },
  });
  await expect.poll(async () => (await accessories(page, 2)).length).toBe(1);
  const [placed] = await accessories(page, 2);
  expect(placed.type).toBe("rhinestone");
  expect(placed.screen).not.toBeNull();
  expect(Math.hypot(placed.screen!.x - target.x, placed.screen!.y - target.y)).toBeLessThan(80);
  // A mesh standing on the nail faces up out of the surface, towards the camera side.
  expect(placed.facing[2]).toBeGreaterThan(0);

  const inspector = page.getByRole("group", { name: "Selected accessory" });
  await expect(inspector).toBeVisible();
  await inspector.getByLabel("Size").press("End");
  await inspector.getByLabel("Rotation").press("ArrowRight");
  await inspector.getByRole("button", { name: "Duplicate" }).click();
  await expect.poll(async () => (await accessories(page, 2)).length).toBe(2);
  await inspector.getByRole("button", { name: "Delete" }).click();
  await expect.poll(async () => (await accessories(page, 2)).length).toBe(1);
  await button(page, "Undo").click();
  await expect.poll(async () => (await accessories(page, 2)).length).toBe(2);
  await button(page, "Undo").click();
  await expect.poll(async () => (await accessories(page, 2)).length).toBe(1);

  // Stays attached when the nail changes shape.
  const before = (await accessories(page, 2))[0].screen!;
  await tab(page, "Shapes");
  await page.getByRole("button", { name: "Stiletto" }).click();
  await expect
    .poll(async () => {
      const [now] = await accessories(page, 2);
      return now?.screen ? Math.hypot(now.screen.x - before.x, now.screen.y - before.y) : -1;
    })
    .toBeGreaterThan(-1);
  expect((await accessories(page, 2)).length).toBe(1);
});

test("tap-to-place works without drag and drop", async ({ page }) => {
  await tab(page, "Decorations");
  await page.getByRole("group", { name: "Accessory library" }).getByRole("button", { name: "3D flower" }).click();
  const point = await page.evaluate(() => window.__nailStudio!.nailScreenPoint(1)!);
  await page.mouse.click(point.x, point.y);
  await expect.poll(async () => (await accessories(page, 1)).length).toBe(1);
  expect((await accessories(page, 1))[0].type).toBe("flower");
});
