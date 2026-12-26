import { expect, test, type Locator, type Page } from "@playwright/test";
import { card, chat, fitsWidth, otherDevice, signIn, startAs, switchTo, tab, toast } from "./helpers";

test("a doctor cancels: the patient is told why and the doctor loses access", async ({ page }) => {
  await startAs(page, "Dr. Iris Valdemor");
  await card(page, "Ana Delmoro").click();
  await expect(page.getByText("Itchy rash on both forearms")).toBeVisible();
  const visit = page.url();
  await page.getByRole("button", { name: "Cancel visit" }).click();
  await page.getByRole("dialog").getByLabel("Reason for the patient").fill("Test reason: clinic is closed that day.");
  await page.getByRole("dialog").getByRole("button", { name: "Cancel visit" }).click();
  await toast(page, "Visit cancelled");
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
  await toast(page, "Visit moved");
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
  await page.getByLabel("Time (Philippine time)").fill("16:45");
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

const specialtyChip = (page: Page, name: string) =>
  page.getByRole("group", { name: "Specialty" }).getByRole("button", { name });
const finishBooking = (page: Page) => page.getByRole("button", { name: /^(Confirm booking|Pay .* and book)$/ });

test("direct booking without a referral", async ({ page }) => {
  await startAs(page, "Ana Delmoro");
  await tab(page, "Book").click();
  await specialtyChip(page, "Dermatology").click();
  await fitsWidth(page);
  await page.getByRole("button", { name: "See times for Dr. Noel Abrantina" }).click();
  await page.getByRole("list", { name: "Open times for Dr. Noel Abrantina" }).getByRole("button").first().click();
  await page.getByLabel("Your note (optional)").fill("Test visit: skin check.");
  await finishBooking(page).click();
  await toast(page, "Booked with Dr. Noel Abrantina");
  await expect(page).toHaveURL(/\/patient\/visits\//);

  await switchTo(page, "Dr. Noel Abrantina");
  await card(page, "Ana Delmoro").click();
  await expect(page.getByText("Test visit: skin check.")).toBeVisible();
  await expect(page.getByText("Penicillin")).toHaveCount(0);
});

test("online visit: paid while booking, meeting link sent, refunded on cancel", async ({ page }) => {
  await startAs(page, "Ana Delmoro");
  await tab(page, "Book").click();
  await page.getByLabel("Search doctors, specialties, hospitals or concerns").fill("Tansay");
  await page.getByRole("button", { name: "See times for Dr. Elmira Tansay" }).click();
  await page.getByRole("list", { name: "Open times for Dr. Elmira Tansay" }).getByRole("button", { name: /Online/ }).first().click();
  await expect(page.getByText("Demo payment. No money moves")).toBeVisible();
  await fitsWidth(page);
  await page.getByRole("button", { name: "Pay ₱600 and book" }).click();
  await toast(page, "Booked with Dr. Elmira Tansay");
  await expect(page.getByText("₱600 paid online (demo)", { exact: true })).toBeVisible();
  await expect(page.getByText("will send the meeting link here")).toBeVisible();

  await switchTo(page, "Dr. Elmira Tansay");
  await expect(card(page, "Ana Delmoro", "Needs a meeting link")).toBeVisible();
  await card(page, "Ana Delmoro").click();
  await page.getByLabel("Meeting link for this online visit").fill("http://meet.example.com/abc");
  await page.getByRole("button", { name: "Send link to patient" }).click();
  await toast(page, "starts with https://");
  await page.getByLabel("Meeting link for this online visit").fill("https://meet.example.com/abc");
  await page.getByRole("button", { name: "Send link to patient" }).click();
  await toast(page, "Link sent to the patient");
  await fitsWidth(page);

  await switchTo(page, "Ana Delmoro");
  await card(page, "Dr. Elmira Tansay", "Family medicine").click();
  await expect(page.getByRole("link", { name: "Join the online visit" })).toHaveAttribute("href", "https://meet.example.com/abc");
  await expect(page.getByText("Opens meet.example.com")).toBeVisible();
  await fitsWidth(page);
  await page.getByRole("button", { name: "Cancel visit" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel visit" }).click();
  await toast(page, "Visit cancelled and refunded");
  await tab(page, /Inbox/).click();
  await expect(page.getByText("₱600 demo payment refunded").first()).toBeVisible();
  await switchTo(page, "Dr. Elmira Tansay");
  await tab(page, /Inbox/).click();
  await expect(page.getByText("₱600 demo payment refunded").first()).toBeVisible();
});

test("search and filter doctors", async ({ page }) => {
  await startAs(page, "Ana Delmoro");
  const search = () => page.getByLabel("Search doctors, specialties, hospitals or concerns");
  await page.getByLabel("Search doctors or specialties").fill("Sinaglaya");
  await page.keyboard.press("Enter");
  await expect(page.getByText("3 doctors")).toBeVisible();
  await search().fill("knee");
  await expect(page.getByText("2 doctors")).toBeVisible();
  await page.getByRole("button", { name: /^Filters/ }).click();
  await page.getByLabel("Hospital or location").selectOption("Mayari Bay Medical Center");
  await expect(page.getByText("1 doctor", { exact: true })).toBeVisible();
  await fitsWidth(page);
  await page.getByRole("button", { name: "Remove filter Mayari Bay Medical Center" }).click();
  await expect(page.getByText("2 doctors")).toBeVisible();
  await search().fill("zzzz");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByText("7 doctors")).toBeVisible();
});

test("choosing your own doctor: letter, and the referrer is told", async ({ page }) => {
  await startAs(page, "Ana Delmoro");
  await card(page, "Cardiology").click();
  await page.getByRole("link", { name: "Referral letter" }).click();
  await expect(page.getByText("Sample only. Not a real medical document.")).toBeVisible();
  await expect(page.getByText("Heart racing on and off")).toBeVisible();
  await expect(page.getByRole("button", { name: "Print or save as PDF" })).toBeVisible();
  await fitsWidth(page);
  await page.getByRole("link", { name: "Back to the referral" }).click();
  await page.getByRole("button", { name: "I'll see my own doctor" }).click();
  await toast(page, "We've let your doctor know");
  await expect(page.getByRole("heading", { name: "You've chosen your own doctor" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Demo: skip ahead 3 days" })).toHaveCount(0);

  await switchTo(page, "Dr. Elmira Tansay");
  await tab(page, "Referrals").click();
  await expect(card(page, "Ana Delmoro", "Own doctor")).toBeVisible();

  await switchTo(page, "Ana Delmoro");
  await card(page, "Cardiology").click();
  await page.getByRole("button", { name: "Book through Doc-Ko instead" }).click();
  await expect(page.getByRole("link", { name: "Choose a doctor and time" })).toBeVisible();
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
  await expect(page).toHaveURL(/\/signin$/);
});

test("patients sign in with a mobile number, doctors with a password", async ({ page }) => {
  // Typing codes and passwords is tested on the local copy only.
  test.skip(!!process.env.BASE_URL, "local only");
  await page.goto("/signin");
  await page.getByLabel("Mobile number").fill("0900 000 0001");
  await page.getByRole("button", { name: "Send code" }).click();
  const code = (await page.getByText(/Demo code:/).locator("strong").textContent())!;
  await page.getByLabel("6-digit code").fill(code === "000000" ? "111111" : "000000");
  await page.getByRole("button", { name: "Sign in", exact: true }).first().click();
  await toast(page, "isn't right or has expired");
  await page.getByLabel("6-digit code").fill(code);
  await page.getByRole("button", { name: "Sign in", exact: true }).first().click();
  await expect(page).toHaveURL(/\/patient$/);

  await tab(page, "Account").click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByLabel("Email").fill("tansay@doc-ko.example");
  await page.getByLabel("Password", { exact: true }).fill("dockodemo2026");
  await page.getByRole("button", { name: "Sign in", exact: true }).last().click();
  await expect(page).toHaveURL(/\/doctor$/);
});

test("the doctors' thread is private and closes to a doctor who loses the visit", async ({ page }) => {
  await startAs(page, "Dr. Iris Valdemor");
  await card(page, "Ana Delmoro").click();
  await expect(page).toHaveURL(/\/doctor\/visits\//);
  const visit = page.url();
  await page.getByRole("link", { name: "Message Dr. Elmira Tansay" }).click();
  await expect(page.getByText("Private to you two, about Ana Delmoro.")).toBeVisible();
  await page.getByRole("textbox", { name: "Message" }).fill("Test private: did a cream help before?");
  await page.getByRole("button", { name: "Send" }).click();
  await toast(page, "Sent");
  const thread = page.url();

  await switchTo(page, "Ana Delmoro");
  await page.goto(thread);
  await expect(page).toHaveURL(/\/messages$/);
  await expect(page.getByText("Test private")).toHaveCount(0);
  const raw = await (await page.request.get(thread)).text();
  expect(raw).not.toContain("Test private");

  await switchTo(page, "Ben Caravilla");
  await page.goto("/messages/p.ana.valdemor");
  await expect(page).toHaveURL(/\/messages$/);

  await switchTo(page, "Dr. Iris Valdemor");
  await page.goto(visit);
  await page.getByRole("button", { name: "Cancel visit" }).click();
  await page.getByRole("dialog").getByLabel("Reason for the patient").fill("Test reason: away that week.");
  await page.getByRole("dialog").getByRole("button", { name: "Cancel visit" }).click();
  await toast(page, "Visit cancelled");
  await page.goto(thread);
  await expect(page).toHaveURL(/\/messages$/);

  await switchTo(page, "Dr. Elmira Tansay");
  await page.goto(thread);
  await expect(chat(page).getByText("Test private: did a cream help before?")).toBeVisible();
  await expect(page.getByText("This conversation is closed.")).toBeVisible();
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
  await page.goto("/signin");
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
  await enter(page.getByRole("button", { name: "Confirm booking" }));
  await toast(page, "Booked with Dr. Mina Lacsaron");
});

test("a family doctor visit leads to an onward referral", async ({ page }) => {
  await startAs(page, "Ana Delmoro");
  await page.getByRole("link", { name: "Book now" }).click();
  await specialtyChip(page, "Family medicine").click();
  await page.getByRole("button", { name: "See times for Dr. Elmira Tansay" }).click();
  await page.getByRole("list", { name: "Open times for Dr. Elmira Tansay" }).getByRole("button").first().click();
  await finishBooking(page).click();
  await toast(page, "Booked with Dr. Elmira Tansay");

  await switchTo(page, "Dr. Elmira Tansay");
  await card(page, "Ana Delmoro").click();
  await expect(page.getByRole("link", { name: "Refer to another doctor" })).toHaveCount(0);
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
  await specialtyChip(page, "Cardiology").click();
  await page.getByRole("link", { name: "View profile of Dr. Paolo Serravilla" }).click();
  await expect(page.getByText("This doctor hasn't shared a profile")).toBeVisible();
  await expect(page.getByText("Test about: I see people on Mondays.")).toHaveCount(0);
});

test("the side menu opens only when asked", async ({ page }) => {
  await signIn(page, "Ana Delmoro");
  await fitsWidth(page);
  await expect(page.getByRole("dialog", { name: "Menu" })).toBeHidden();
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Menu" })).toBeHidden();
});

test("conversations stay beside the open chat, so switching is one tap", async ({ page }) => {
  await startAs(page, "Dr. Elmira Tansay");
  await page.goto("/messages/p.ana.tansay");
  await expect(page.getByRole("heading", { level: 2, name: "Ana Delmoro" })).toBeVisible();
  await fitsWidth(page);
  const wide = page.viewportSize()!.width >= 1024;
  const others = wide ? page.getByRole("list", { name: "Conversations" }) : page.getByRole("navigation", { name: "Switch conversation" });
  await others.getByRole("link", { name: /^Ben Caravilla/ }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Ben Caravilla" })).toBeVisible();
  await expect(others.getByRole("link", { name: /^Ben Caravilla/ })).toHaveAttribute("aria-current", "page");
});

test("a doctor sets weekly hours in one go, without touching booked visits", async ({ page }) => {
  await startAs(page, "Dr. Iris Valdemor");
  await tab(page, "Schedule").click();
  await page.getByText("Set my weekly hours").click();
  await page.getByRole("button", { name: "Tuesday", exact: true }).click();
  await page.getByRole("button", { name: "Thursday", exact: true }).click();
  await page.getByLabel("Time 1").fill("18:15");
  await page.getByLabel("For how long").selectOption("2");
  await fitsWidth(page);
  await page.getByRole("button", { name: "Set 4 times" }).click();
  await toast(page, "Schedule saved: added 4");
  await page.getByRole("button", { name: "Set 4 times" }).click();
  await toast(page, "already on your schedule");

  // Replace everything open in those weeks with Mondays only; Ana's booking stays.
  await page.getByRole("button", { name: "Tuesday", exact: true }).click();
  await page.getByRole("button", { name: "Thursday", exact: true }).click();
  await page.getByRole("button", { name: "Monday", exact: true }).click();
  await page.getByRole("checkbox", { name: /Replace my other open times/ }).check();
  await page.getByRole("button", { name: "Set 2 times" }).click();
  await toast(page, "removed");
  await tab(page, "Visits").click();
  await expect(card(page, "Ana Delmoro")).toBeVisible();
});

test("a visitor browses without an account, and booking asks them to sign up", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: /Your doctor, your choice/ })).toBeVisible();
  await page.getByLabel("Search doctors, specialties, hospitals or concerns").fill("knee");
  await expect(page.getByText("2 doctors")).toBeVisible();
  await fitsWidth(page);
  await page.getByRole("link", { name: /View profile of Dr\. Rico Almonria/ }).click();
  await expect(page.getByRole("heading", { name: "Doctor profile" })).toBeVisible();
  await expect(page.getByText("Sees patients for")).toBeVisible();
  await fitsWidth(page);
  // The patient's own pages still need an account.
  await page.goto("/patient");
  await expect(page).toHaveURL(/\/signin$/);

  await page.goto("/");
  await page.getByRole("link", { name: "Book Dr. Rico Almonria" }).click();
  await expect(page.getByRole("heading", { name: "Sign up to book" })).toBeVisible();
  await fitsWidth(page);
});

test("signing up with a sample number lands on the doctor being booked", async ({ page }) => {
  // Typing codes is tested on the local copy only.
  test.skip(!!process.env.BASE_URL, "local only");
  await page.goto("/");
  await page.getByRole("link", { name: "Book Dr. Rico Almonria" }).click();
  await page.getByLabel("Full name").fill("Test Visitor");
  await page.getByLabel("Age").fill("30");
  await page.getByLabel("Mobile number").fill("0917 555 0101");
  await page.getByRole("button", { name: "Send code" }).click();
  await toast(page, "starting 0900");
  await page.getByLabel("Mobile number").fill("0900 555 0101");
  await page.getByRole("button", { name: "Send code" }).click();
  const code = (await page.getByText(/Demo code:/).locator("strong").textContent())!;
  await page.getByLabel("6-digit code").fill(code);
  await page.getByRole("button", { name: "Create account and continue" }).click();
  await expect(page.getByRole("heading", { name: "Times with Dr. Rico Almonria" })).toBeVisible();
  await page.getByRole("list", { name: "Open times for Dr. Rico Almonria" }).getByRole("button").first().click();
  await page.getByRole("button", { name: /^(Confirm booking|Pay .* and book)$/ }).click();
  await toast(page, "Booked with Dr. Rico Almonria");

  await switchTo(page, "Dr. Rico Almonria");
  await expect(card(page, "Test Visitor")).toBeVisible();
});
