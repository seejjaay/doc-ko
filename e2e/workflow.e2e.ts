import { expect, test, type Locator, type Page } from "@playwright/test";
import { card, fitsWidth, otherDevice, signIn, startAs, switchTo, tab, toast } from "./helpers";

test("a specialist declines: the patient is told why and the doctor loses access", async ({ page }) => {
  await startAs(page, "Dr. Iris Valdemor");
  await card(page, "Ana Delmoro").click();
  await expect(page.getByText("Penicillin")).toBeVisible();
  const visit = page.url();
  await page.getByRole("button", { name: "Decline" }).click();
  await page.getByRole("dialog").getByLabel("Reason for the patient").fill("Test reason: clinic is closed that day.");
  await page.getByRole("dialog").getByRole("button", { name: "Decline booking" }).click();
  await toast(page, "Declined");
  await expect(page).toHaveURL(/\/doctor$/);
  await page.goto(visit);
  await expect(page).toHaveURL(/\/doctor$/);

  await switchTo(page, "Ana Delmoro");
  await expect(card(page, "Dermatology", "To book")).toBeVisible();
  await tab(page, /Inbox/).click();
  await expect(page.getByText("Test reason: clinic is closed that day.")).toBeVisible();
  await fitsWidth(page);
});

test("a patient changes the time, then cancels", async ({ page }) => {
  await startAs(page, "Ana Delmoro");
  await card(page, "Dermatology").click();
  await page.getByRole("link", { name: "Change time" }).click();
  await page.getByRole("list", { name: "Other open times" }).getByRole("button").first().click();
  await fitsWidth(page);
  await page.getByRole("button", { name: /^Move to/ }).click();
  await toast(page, "New time sent to the doctor to confirm");
  await expect(page.locator(".chip-booked")).toBeVisible();

  await page.getByRole("button", { name: "Cancel visit" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel visit" }).click();
  await toast(page, "Visit cancelled");
  await expect(page.getByRole("link", { name: "Choose a doctor and time" })).toBeVisible();
  await expect(page.getByText(/Ana Delmoro cancelled the visit/)).toBeVisible();
});

test("a specialist's new open time can be booked by a patient", async ({ page }) => {
  await startAs(page, "Dr. Paolo Serravilla");
  await tab(page, "Schedule").click();
  const date = new Date(Date.now() + 20 * 86_400_000).toISOString().slice(0, 10);
  await page.getByLabel("Date").fill(date);
  await page.getByLabel(/^Time/).fill("16:45");
  await page.getByRole("button", { name: "Add time" }).click();
  await toast(page, "Added");
  await expect(page.getByRole("button", { name: /Remove .*4:45/ })).toBeVisible();
  await fitsWidth(page);

  await switchTo(page, "Ana Delmoro");
  await card(page, "Cardiology").click();
  await page.getByRole("link", { name: "Choose a doctor and time" }).click();
  await page.getByRole("button", { name: "See times for Dr. Paolo Serravilla" }).click();
  // Move through the calendar to that day.
  const day = page.locator(`[data-date="${date}"]`);
  while (!(await day.isVisible())) await page.getByRole("button", { name: "Next month" }).click();
  await day.click();
  await expect(page.getByRole("button", { name: /4:45/ })).toBeVisible();

  await switchTo(page, "Dr. Paolo Serravilla");
  await tab(page, "Schedule").click();
  await page.getByLabel("Date").fill(date);
  await page.getByRole("button", { name: /Remove .*4:45/ }).click();
  await toast(page, "Time removed");
});

test("direct booking without a referral", async ({ page }) => {
  await startAs(page, "Ana Delmoro");
  await tab(page, "Book").click();
  await page.getByRole("navigation", { name: "Specialty" }).getByRole("link", { name: "Dermatology" }).click();
  await fitsWidth(page);
  await page.getByRole("button", { name: "See times for Dr. Noel Abrantina" }).click();
  await page.getByRole("list", { name: "Open times for Dr. Noel Abrantina" }).getByRole("button").first().click();
  await page.getByLabel("What is the visit for? (optional)").fill("Test visit: skin check.");
  await page.getByRole("checkbox", { name: /Reason for the visit/ }).check();
  await page.getByRole("button", { name: "Book and share 1 of 4 details" }).click();
  await toast(page, "Sent to Dr. Noel Abrantina to confirm");
  await expect(page).toHaveURL(/\/patient\/visits\//);

  await switchTo(page, "Dr. Noel Abrantina");
  await card(page, "Ana Delmoro").click();
  await expect(page.getByText("Test visit: skin check.")).toBeVisible();
  await expect(page.getByText("Penicillin")).toHaveCount(0);
});

test("nobody can open another person's records", async ({ page }) => {
  await startAs(page, "Ana Delmoro");
  const referral = await card(page, "Cardiology").getAttribute("href");
  await card(page, "Dermatology").click();
  await expect(page.getByRole("heading", { name: "Your visit" })).toBeVisible();

  await switchTo(page, "Ben Caravilla");
  await page.goto(referral!);
  await expect(page).toHaveURL(/\/patient$/);
  await page.goto("/doctor");
  await expect(page).toHaveURL(/\/patient$/);

  await switchTo(page, "Dr. Mina Lacsaron");
  await expect(page.getByRole("main").getByText("Ana Delmoro")).toHaveCount(0);

  // Receiving a patient never opens the sender's page, which shows everything the sender wrote.
  await switchTo(page, "Dr. Iris Valdemor");
  await page.goto(referral!.replace("/patient/", "/doctor/referrals/"));
  await expect(page).toHaveURL(/\/doctor\/referrals$/);
  await page.goto("/doctor/referrals/new?patient=ana");
  await expect(page.getByText("You can refer a patient once")).toBeVisible();

  await tab(page, "Account").click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in with one tap" })).toBeVisible();
  await page.goto("/patient");
  await expect(page).toHaveURL(/\/$/);
});

test("email and password sign-in", async ({ page }) => {
  // Typing passwords is tested on the local copy only.
  test.skip(!!process.env.BASE_URL, "local only");
  await page.goto("/");
  await page.getByLabel("Email").fill("ana@doc-ko.example");
  await page.getByLabel("Password", { exact: true }).fill("not-the-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await toast(page, "don't match");
  await page.getByLabel("Password", { exact: true }).fill("dockodemo2026");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/patient$/);
});

async function createLink(page: Page) {
  await startAs(page, "Ana Delmoro");
  await card(page, "Cardiology").click();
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

  await switchTo(page, "Dr. Elmira Tansay");
  await tab(page, "Referrals").click();
  await card(page, "Ana Delmoro", "Cardiology").click();
  await expect(page.getByText("Test reply: I can see them")).toBeVisible();
  await expect(page.locator(".chip-note_returned")).toBeVisible();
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
  await startAs(page, "Ana Delmoro");
  const referral = await card(page, "Cardiology").getAttribute("href");
  await tab(page, "Account").click();
  await page.getByRole("link", { name: "Open on your phone" }).click();
  await expect(page.getByRole("img", { name: /QR code/ })).toBeVisible();
  await fitsWidth(page);
  const join = await page.getByLabel("Or open this address").inputValue();

  const phone = await otherDevice(browser);
  await phone.goto(join);
  await signIn(phone, "Ana Delmoro");
  await expect(phone.locator(`a.card[href="${referral}"]`)).toBeVisible();
});

test("a save that never finishes says what to do", async ({ page }) => {
  await startAs(page, "Ana Delmoro");
  await card(page, "Cardiology").click();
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
  for (let i = 0; i < 80; i++) {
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
  await enter(page.getByRole("button", { name: /^Ana Delmoro/ }));
  await enter(card(page, "Cardiology"));
  await enter(page.getByRole("link", { name: "Demo: skip ahead 3 days" }));
  await enter(page.getByRole("button", { name: "Too expensive" }));
  const cheaper = page.locator("li.card", { has: page.getByRole("heading", { name: "Dr. Mina Lacsaron" }) });
  await enter(cheaper.getByRole("link", { name: /\d:\d\d/ }).first());
  await enter(page.getByRole("button", { name: "Select all" }));
  await enter(page.getByRole("button", { name: "Book and share 4 of 4 details" }));
  await toast(page, "Sent to Dr. Mina Lacsaron to confirm");
});

test("a family doctor visit leads to an onward referral", async ({ page }) => {
  await startAs(page, "Ana Delmoro");
  await page.getByRole("link", { name: "Book now" }).click();
  await page.getByRole("navigation", { name: "Specialty" }).getByRole("link", { name: "Family medicine" }).click();
  await page.getByRole("button", { name: "See times for Dr. Elmira Tansay" }).click();
  await page.getByRole("list", { name: "Open times for Dr. Elmira Tansay" }).getByRole("button").first().click();
  await page.getByRole("button", { name: "Book and share no health details" }).click();
  await toast(page, "Sent to Dr. Elmira Tansay to confirm");

  await switchTo(page, "Dr. Elmira Tansay");
  await card(page, "Ana Delmoro").click();
  await expect(page.getByRole("link", { name: "Refer to another doctor" })).toHaveCount(0);
  await page.getByRole("button", { name: "Confirm visit" }).click();
  await toast(page, "Visit confirmed");
  await page.getByRole("button", { name: "Mark as seen" }).click();
  await page.getByRole("link", { name: "Refer to another doctor" }).click();
  await expect(page.getByLabel("Patient")).toHaveValue("ana");
  await page.getByLabel("Specialty").selectOption("Orthopedics");
  await page.getByLabel("Reason for referral").fill("Test onward referral: sore ankle.");
  await fitsWidth(page);
  await page.getByRole("button", { name: "Send referral" }).click();
  await toast(page, "Referral sent to Ana Delmoro");
  await expect(page).toHaveURL(/\/doctor\/referrals\//);

  await switchTo(page, "Ana Delmoro");
  await expect(card(page, "Orthopedics", "To book")).toBeVisible();
});

test("patients read the profile a doctor writes", async ({ page }) => {
  await startAs(page, "Dr. Paolo Serravilla");
  await tab(page, "Account").click();
  await page.getByRole("link", { name: "Your public profile" }).click();
  await expect(page.getByRole("button", { name: "Save profile" })).toBeDisabled();
  await page.getByLabel("About you").fill("Test about: I see people on Mondays.");
  await page.getByLabel("Estimated fee in pesos").fill("2500");
  await fitsWidth(page);
  await page.getByRole("button", { name: "Save profile" }).click();
  await toast(page, "Profile saved");

  await switchTo(page, "Ana Delmoro");
  await card(page, "Cardiology").click();
  await page.getByRole("link", { name: "Choose a doctor and time" }).click();
  await page.getByRole("link", { name: "View profile of Dr. Paolo Serravilla" }).click();
  await expect(page.getByText("Test about: I see people on Mondays.")).toBeVisible();
  await expect(page.getByText("₱2,500")).toBeVisible();
  await fitsWidth(page);
  await page.getByRole("link", { name: "See open times" }).click();
  await expect(page.getByRole("heading", { name: "Times with Dr. Paolo Serravilla" })).toBeVisible();

  await switchTo(page, "Dr. Paolo Serravilla");
  await tab(page, "Account").click();
  await page.getByRole("link", { name: "Your public profile" }).click();
  await page.getByLabel("Show my profile to patients").uncheck();
  await page.getByRole("button", { name: "Save profile" }).click();
  await toast(page, "Profile saved");

  await switchTo(page, "Ana Delmoro");
  await tab(page, "Book").click();
  await page.getByRole("navigation", { name: "Specialty" }).getByRole("link", { name: "Cardiology" }).click();
  await page.getByRole("link", { name: "View profile of Dr. Paolo Serravilla" }).click();
  await expect(page.getByText("This doctor hasn't shared a profile")).toBeVisible();
  await expect(page.getByText("Test about: I see people on Mondays.")).toHaveCount(0);
});
