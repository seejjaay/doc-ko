import { expect, type Browser, type Page } from "@playwright/test";

export const toast = (page: Page, text: string) => expect(page.getByRole("status").filter({ hasText: text })).toBeVisible();

const homeOf = (name: string) => new RegExp(`/${name.startsWith("Dr.") ? "doctor" : "patient"}$`);
const startsWith = (name: string) => new RegExp(`^${name.replace(/\./g, "\\.")}`);

/** One-tap sign-in from the sign-in screen. */
export async function signIn(page: Page, name: string) {
  await page.goto("/signin");
  await page.getByRole("button", { name: startsWith(name) }).click();
  await expect(page).toHaveURL(homeOf(name));
}

export async function switchTo(page: Page, name: string) {
  await page.getByRole("button", { name: "Switch account" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: startsWith(name) }).click();
  // Wait for that person's screen, so the next tap can't land on the one being left.
  await expect(page).toHaveURL(homeOf(name));
  await expect(page.getByRole("main").getByText(`${name},`)).toBeVisible();
}

/** Uses the bottom tabs on a phone, and opens the side menu where there are none. */
export const tab = (page: Page, name: string | RegExp) => ({
  async click() {
    // Decided by width, not by what has rendered so far. 1024 is where the bottom tabs give way to the menu.
    const wide = page.viewportSize()!.width >= 1024;
    if (wide) await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("navigation", { name: wide ? "Menu" : "Main" }).getByRole("link", { name }).click();
  },
});

export async function startAs(page: Page, name: string) {
  await signIn(page, name);
  await tab(page, "Account").click();
  await page.getByRole("main").getByRole("button", { name: "Reset demo data" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Reset demo data" }).click();
  await toast(page, "Demo data reset");
  await expect(page).toHaveURL(homeOf(name));
}

export const chat = (page: Page) => page.getByRole("list", { name: "Messages" });

export const card = (page: Page, ...texts: string[]) =>
  texts.reduce((found, text) => found.filter({ hasText: text }), page.locator("a.card")).first();

/** A separate device with no cookies, like an outside doctor's browser or a second phone. */
export async function otherDevice(browser: Browser) {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
  return context.newPage();
}

/** The phone layout must never scroll sideways. */
export async function fitsWidth(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, `sideways scroll on ${page.url()}`).toBeLessThanOrEqual(0);
  const shots = process.env.SHOTS;
  if (shots) {
    const name = new URL(page.url()).pathname.replace(/[0-9a-f-]{36}/g, "id").replace(/\/s\/.+/, "/s").replace(/\W+/g, "-") || "home";
    await page.screenshot({ path: `${shots}/${page.viewportSize()!.width}${name}.png`, fullPage: true });
  }
}
