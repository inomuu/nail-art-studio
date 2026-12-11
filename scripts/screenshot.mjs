// Captures the studio in a headless browser. Needs a running server:
//   node scripts/screenshot.mjs <url> <out.png> [width] [height] [shapes]
// `shapes` is an optional comma-separated list of shape card labels for nails 1-5.
// Prints any console errors or warnings the page produced.
import { chromium, devices } from "@playwright/test";

const [url, out, width = "1440", height = "900", shapes] = process.argv.slice(2);
const phone = Number(width) < 640;

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const context = await browser.newContext({
  ...(phone ? devices["Pixel 7"] : {}),
  viewport: { width: Number(width), height: Number(height) },
});
const page = await context.newPage();
page.on("console", (message) => {
  if (message.type() === "error" || message.type() === "warning") console.log(message.type(), message.text());
});
page.on("pageerror", (error) => console.log("pageerror", error.message));
await page.goto(url);
await page.locator('[data-testid="stage"][data-ready="true"]').waitFor({ timeout: 90_000 });
if (shapes) {
  const nails = ["Thumb", "Index", "Middle", "Ring", "Little"];
  const library = page.getByRole("group", { name: "Nail shape library" });
  for (const [index, shape] of shapes.split(",").entries()) {
    await page.getByRole("button", { name: `${nails[index]} nail`, exact: true }).click();
    await library.getByRole("button", { name: shape, exact: true }).click();
  }
  await page.getByRole("button", { name: "Middle nail", exact: true }).click();
  await page.mouse.move(0, 0);
  await page.evaluate(() => document.activeElement?.blur());
}
await page.waitForTimeout(2500);
await page.screenshot({ path: out });
await browser.close();
