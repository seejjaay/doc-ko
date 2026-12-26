import { expect, type Page } from "@playwright/test";

export const toast = (page: Page, text: string) => expect(page.getByRole("status").filter({ hasText: text })).toBeVisible();

export async function switchTo(page: Page, role: "Patient" | "Referring doctor" | "Specialist") {
  await page.getByRole("navigation", { name: "Switch demo role" }).getByRole("button", { name: role }).click();
  // Wait for that role's screen, so the next tap can't land on the one being left.
  const path = { Patient: "patient", "Referring doctor": "doctor", Specialist: "specialist" }[role];
  await expect(page).toHaveURL(new RegExp(`/${path}$`));
}

export async function startAs(page: Page, role: RegExp, path: string) {
  await page.goto("/");
  await page.getByRole("button", { name: role }).click();
  await expect(page).toHaveURL(new RegExp(`${path}$`));
  await page.getByRole("button", { name: "Reset demo data" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Reset demo data" }).click();
  await toast(page, "Demo data reset");
}

/** The phone layout must never scroll sideways. */
export async function fitsWidth(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, `sideways scroll on ${page.url()}`).toBeLessThanOrEqual(0);
  const shots = process.env.SHOTS;
  if (shots) {
    const name = new URL(page.url()).pathname.replace(/[0-9a-f-]{36}/g, "id").replace(/\W+/g, "-") || "home";
    await page.screenshot({ path: `${shots}/${page.viewportSize()!.width}${name}.png`, fullPage: true });
  }
}
