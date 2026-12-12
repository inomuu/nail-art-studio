// Paints a sample design on all five nails with different brushes, then captures the studio.
// Needs a running server: node scripts/paint-screenshot.mjs <url> <out.png>
import { chromium } from "@playwright/test";

const [url, out] = process.argv.slice(2);
const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (error) => console.log("pageerror", error.message));
await page.goto(url);
await page.locator('[data-testid="stage"][data-ready="true"]').waitFor({ timeout: 90_000 });
await page.waitForFunction(() => window.__nailStudio?.geometrySignature(0) != null);
await page.getByRole("tab", { name: "Brushes" }).click();
await page.waitForTimeout(1500);
const library = page.getByRole("group", { name: "Brush library" });
const brushes = ["Normal", "Glitter", "Gradient", "Soft", "Fine liner"];
const colors = ["Cherry", "Butter", "Sky blue", "Lilac", "Ink black"];
for (let id = 0; id < 5; id++) {
  await library.getByRole("button", { name: brushes[id], exact: true }).click();
  await page.getByRole("button", { name: colors[id], exact: true }).click();
  const p = await page.evaluate((i) => window.__nailStudio.nailScreenPoint(i), id);
  await page.mouse.move(p.x - 25, p.y - 40);
  await page.mouse.down();
  await page.mouse.move(p.x + 25, p.y - 15, { steps: 8 });
  await page.mouse.move(p.x - 20, p.y + 15, { steps: 8 });
  await page.mouse.move(p.x + 20, p.y + 50, { steps: 6 });
  await page.mouse.up();
}
await library.getByRole("button", { name: "Dotting tool", exact: true }).click();
await page.getByRole("button", { name: "Milk white", exact: true }).click();
const p0 = await page.evaluate(() => window.__nailStudio.nailScreenPoint(0));
for (const [dx, dy] of [[-15, -15], [10, 10], [-5, 40]]) await page.mouse.click(p0.x + dx, p0.y + dy);
await page.mouse.move(0, 0);
await page.waitForTimeout(2000);
await page.screenshot({ path: out });
await browser.close();
