import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";
import { fitsWidth, startAs, switchTo, toast } from "./helpers";

/** A separate device with no demo cookie, like an outside doctor's browser or a second phone. */
async function otherDevice(browser: Browser) {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
  return context.newPage();
}

test("direct booking without a referral", async ({ page }) => {
  await startAs(page, /I'm a patient/, "/patient");
  await page.getByRole("link", { name: "Book a doctor without a referral" }).click();
  await page.getByRole("navigation", { name: "Specialty" }).getByRole("link", { name: "Dermatology" }).click();
  await fitsWidth(page);
  await page.getByRole("list", { name: "Open times for Dr. Noel Abrantina" }).getByRole("button").first().click();
  await page.getByLabel("What is the visit for? (optional)").fill("Test visit: skin check.");
  await page.getByRole("checkbox", { name: /Reason for the visit/ }).check();
  await page.getByRole("button", { name: "Book and share 1 of 4 details" }).click();
  await toast(page, "Booked with Dr. Noel Abrantina");
  await expect(page.getByRole("heading", { name: "Booked without a referral" })).toBeVisible();

  await switchTo(page, "Specialist");
  await page.getByRole("link", { name: /Ana Delmoro/ }).first().click();
  await expect(page.getByText("Test visit: skin check.")).toBeVisible();
  await expect(page.getByText("Penicillin")).toHaveCount(0);
});

async function createLink(page: Page) {
  await startAs(page, /I'm a patient/, "/patient");
  await page.locator("a.sheet", { hasText: "Cardiology" }).first().click();
  await page.getByText("Seeing a doctor outside the network?").click();
  await page.getByRole("checkbox", { name: /Allergies/ }).check();
  await page.getByRole("button", { name: "Create secure link" }).click();
  await toast(page, "Secure link created");
  return page.getByLabel("Your secure link").inputValue();
}

test("secure link: outside doctor sees only approved details and replies", async ({ page, browser }) => {
  const url = await createLink(page);
  await fitsWidth(page);

  const doctor = await otherDevice(browser);
  await doctor.goto(url);
  await expect(doctor.getByText("Penicillin")).toBeVisible();
  const raw = await (await doctor.request.get(url)).text();
  expect(raw).toContain("Penicillin");
  expect(raw).not.toContain("Cetirizine");
  expect(raw).not.toContain("Heart racing");
  await fitsWidth(doctor);
  await doctor.getByLabel("Your name").fill("Test Outside Doctor");
  await doctor.getByLabel(/Reply to/).fill("Test reply: I can see them on Friday.");
  await doctor.getByRole("button", { name: "Send reply" }).click();
  await expect(doctor.getByRole("heading", { name: "Your reply was sent" })).toBeVisible();

  await switchTo(page, "Referring doctor");
  await page.locator("a.sheet", { hasText: "Ana Delmoro" }).filter({ hasText: "Cardiology" }).first().click();
  await expect(page.getByText("Test reply: I can see them")).toBeVisible();
  await expect(page.locator(".stamp-note_returned")).toBeVisible();
  await fitsWidth(page);
});

test("a revoked or made-up link shows nothing", async ({ page, browser }) => {
  const url = await createLink(page);
  await page.getByRole("button", { name: "Revoke link" }).click();
  await toast(page, "Link revoked");

  const doctor = await otherDevice(browser);
  await doctor.goto(url);
  await expect(doctor.getByRole("heading", { name: "This link has been turned off" })).toBeVisible();
  await expect(doctor.getByText("Penicillin")).toHaveCount(0);
  await doctor.goto(new URL("/s/not-a-real-link", url).toString());
  await expect(doctor.getByRole("heading", { name: "This link doesn't work" })).toBeVisible();
});

test("a second device joins the same demo copy", async ({ page, browser }) => {
  await startAs(page, /I'm a patient/, "/patient");
  const referral = await page.locator("a.sheet", { hasText: "Cardiology" }).first().getAttribute("href");
  await page.getByRole("link", { name: "On your phone" }).click();
  await expect(page.getByRole("img", { name: /QR code/ })).toBeVisible();
  await fitsWidth(page);
  const join = await page.getByLabel("Or open this address").inputValue();

  const phone = await otherDevice(browser);
  await phone.goto(join);
  await expect(phone).toHaveURL(/\/patient$/);
  await expect(phone.locator(`a.sheet[href="${referral}"]`)).toBeVisible();
});

test("a save that never finishes says what to do", async ({ page }) => {
  await startAs(page, /I'm a patient/, "/patient");
  await page.locator("a.sheet", { hasText: "Cardiology" }).first().click();
  await page.getByRole("link", { name: "Demo: skip ahead 3 days" }).click();
  await expect(page.getByRole("heading", { name: "What's stopping you?" })).toBeVisible();
  // Saves are POSTs: leave them unanswered.
  await page.route("**/patient/**", (route) => (route.request().method() === "POST" ? undefined : route.continue()));
  await page.getByRole("button", { name: "Too far" }).click();
  await toast(page, "Still working");
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

/** Presses Tab until the target has focus, as someone without a mouse or touch would. */
async function tabTo(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  for (let i = 0; i < 60; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error(`Not reachable with Tab: ${target}`);
}

test("too expensive can be booked with the keyboard alone", async ({ page }) => {
  await page.goto("/");
  const enter = async (target: Locator) => {
    await tabTo(page, target);
    await page.keyboard.press("Enter");
  };
  await enter(page.getByRole("button", { name: /I'm a patient/ }));
  await enter(page.locator("a.sheet", { hasText: "Cardiology" }).first());
  await enter(page.getByRole("link", { name: "Demo: skip ahead 3 days" }));
  await enter(page.getByRole("button", { name: "Too expensive" }));
  const cheaper = page.locator("li.sheet", { has: page.getByRole("heading", { name: "Dr. Mina Lacsaron" }) });
  await enter(cheaper.getByRole("link").first());
  await enter(page.getByRole("button", { name: "Select all" }));
  await enter(page.getByRole("button", { name: "Book and share 4 of 4 details" }));
  await toast(page, "Booked with Dr. Mina Lacsaron");
});
