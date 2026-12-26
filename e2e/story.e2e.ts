import { expect, test } from "@playwright/test";
import { card, fitsWidth, startAs, switchTo, tab, toast } from "./helpers";

test("core flow: refer, book, share, confirm, note returned", async ({ page }) => {
  await startAs(page, "Dr. Elmira Tansay");
  await tab(page, "Referrals").click();
  await fitsWidth(page);
  await page.getByRole("link", { name: "Refer a patient" }).click();
  await page.getByLabel("Patient").selectOption({ label: "Ana Delmoro" });
  await page.getByLabel("Specialty").selectOption("Cardiology");
  await page.getByLabel("Reason for referral").fill("Test referral: skipped beats after climbing stairs.");
  await page.getByLabel("Recommend a doctor (optional)").selectOption("serravilla");
  await fitsWidth(page);
  await page.getByRole("button", { name: "Send referral" }).click();
  await toast(page, "Referral sent to Ana Delmoro");
  await expect(page.locator(".chip-to_book")).toBeVisible();

  await switchTo(page, "Ana Delmoro");
  await fitsWidth(page);
  await card(page, "Cardiology").click();
  await expect(page.getByRole("definition").filter({ hasText: "Test referral: skipped beats" })).toBeVisible();
  await fitsWidth(page);
  await page.getByRole("link", { name: "Choose a doctor and time" }).click();
  await fitsWidth(page);
  await page.getByRole("button", { name: "See times for Dr. Paolo Serravilla" }).click();
  await page.getByRole("group", { name: "Open times for Dr. Paolo Serravilla" }).getByRole("button").first().click();
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(0);
  await page.getByRole("checkbox", { name: /Reason for the visit/ }).check();
  await page.getByRole("checkbox", { name: /Allergies/ }).check();
  await fitsWidth(page);
  await page.getByRole("button", { name: "Book and share 2 of 4 details" }).click();
  await toast(page, "Sent to Dr. Paolo Serravilla to confirm");
  await expect(page.locator(".chip-booked")).toBeVisible();

  await switchTo(page, "Dr. Paolo Serravilla");
  await expect(page.getByRole("heading", { name: "To confirm" })).toBeVisible();
  await card(page, "Ana Delmoro").click();
  await expect(page.getByText("Penicillin")).toBeVisible();
  await fitsWidth(page);
  // Unapproved details must be absent from the response itself, not just hidden.
  const raw = await (await page.request.get(page.url())).text();
  expect(raw).toContain("Penicillin");
  expect(raw).not.toContain("Cetirizine");
  expect(raw).not.toContain("Asthma as a child");
  await page.getByRole("button", { name: "Confirm visit" }).click();
  await toast(page, "Visit confirmed");
  await page.getByRole("button", { name: "Mark as seen" }).click();
  await toast(page, "Marked as seen");
  await page.getByLabel(/Note back to/).fill("Test note: exam done, follow-up in two weeks.");
  await page.getByRole("button", { name: "Send note" }).click();
  await toast(page, "Note sent to the referring doctor");

  await switchTo(page, "Dr. Elmira Tansay");
  await tab(page, /Inbox/).click();
  await page.getByRole("button", { name: /Dr\. Paolo Serravilla sent a note back/ }).first().click();
  await expect(page.getByText("Test note: exam done")).toBeVisible();
  await expect(page.locator(".chip-note_returned")).toBeVisible();
  await fitsWidth(page);
});

test("too expensive: cheaper specialist booked, doctor sees the reason", async ({ page }) => {
  await startAs(page, "Ana Delmoro");
  await card(page, "Cardiology").click();
  await page.getByRole("link", { name: "Demo: skip ahead 3 days" }).click();
  await page.getByRole("button", { name: "Too expensive" }).click();
  await expect(page.getByRole("heading", { name: "Lower fees than Dr. Paolo Serravilla (₱1,800)" })).toBeVisible();
  await fitsWidth(page);

  const cheaper = page.locator("li.card", { has: page.getByRole("heading", { name: "Dr. Mina Lacsaron" }) });
  await expect(cheaper.getByText("₱900")).toBeVisible();
  await cheaper.getByRole("link", { name: /\d:\d\d/ }).first().click();
  await page.getByRole("button", { name: "Select all" }).click();
  await page.getByRole("button", { name: "Book and share 4 of 4 details" }).click();
  await toast(page, "Sent to Dr. Mina Lacsaron to confirm");
  await expect(page.locator(".chip-booked")).toBeVisible();

  await switchTo(page, "Dr. Elmira Tansay");
  await tab(page, "Referrals").click();
  await card(page, "Ana Delmoro", "Cardiology").click();
  await expect(page.getByRole("heading", { name: "What was in the way" })).toBeVisible();
  await expect(page.getByText("Too expensive", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Waiting for confirmation from Dr. Mina Lacsaron" })).toBeVisible();
  await fitsWidth(page);
});

test("nervous: question goes to the referring doctor and is answered", async ({ page }) => {
  await startAs(page, "Ana Delmoro");
  await card(page, "Cardiology").click();
  await page.getByRole("link", { name: "Demo: skip ahead 3 days" }).click();
  await page.getByRole("button", { name: "Nervous or unsure" }).click();
  await page.getByLabel(/Your question for/).fill("Test question: what happens at the visit?");
  await page.getByRole("button", { name: "Send question" }).click();
  await toast(page, "Question sent to your doctor");

  await switchTo(page, "Dr. Elmira Tansay");
  await tab(page, "Referrals").click();
  await card(page, "Ana Delmoro", "Cardiology").click();
  await page.getByLabel("Your answer").fill("Test answer: a short history and a heart tracing.");
  await page.getByRole("button", { name: "Send answer" }).click();
  await toast(page, "Answer sent to the patient");

  await switchTo(page, "Ana Delmoro");
  await card(page, "Cardiology").click();
  await expect(page.getByText("Test answer: a short history").first()).toBeVisible();
  await fitsWidth(page);
});
