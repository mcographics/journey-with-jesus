import { expect, test } from "@playwright/test";

test("Contact Us is linked only in the shared footer and opens the contact form", async ({ page }) => {
  await page.goto("/company/");
  const footer = page.getByRole("navigation", { name: "Footer navigation" });
  const contact = footer.getByRole("link", { name: "Contact Us" });
  await expect(contact).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Contact Us" })).toHaveCount(1);
  await contact.click();
  await expect(page).toHaveURL(/\/contact\/$/);
  await expect(page.getByRole("heading", { name: "Contact Us", level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Send a message" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Your name" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Email address" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Subject" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Your message" })).toBeVisible();
  await expect(page.getByRole("checkbox")).toHaveCount(1);
});

test("Contact form stays inside a narrow mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/contact/");
  await expect(page.getByRole("heading", { name: "Contact Us" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Send message" })).toBeVisible();
  const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(pageWidth).toBeLessThanOrEqual(390);
});

test("Contact form sends the visitor address and consent to the configured relay", async ({ page }) => {
  const endpoint = "https://formsubmit.co/test-contact-form-fixture";
  await page.route(endpoint, (route) => route.fulfill({
    status: 200,
    contentType: "text/html",
    body: "<h1>Test relay accepted the message</h1>",
  }));

  await page.goto("/contact/");
  await page.getByRole("textbox", { name: "Your name" }).fill("Contact visitor");
  await page.getByRole("textbox", { name: "Email address" }).fill("visitor@example.com");
  await page.getByRole("textbox", { name: "Subject" }).fill("Question about the studio");
  await page.getByRole("textbox", { name: "Your message" }).fill("This is a synthetic test message.");
  const consent = page.getByRole("checkbox");
  await expect(consent).toHaveJSProperty("required", true);
  await consent.check();

  const [request] = await Promise.all([
    page.waitForRequest((req) => req.url() === endpoint && req.method() === "POST"),
    page.getByRole("button", { name: "Send message" }).click(),
  ]);
  const payload = new URLSearchParams(request.postData() ?? "");
  expect(payload.get("email")).toBe("visitor@example.com");
  expect(payload.get("subject")).toBe("Question about the studio");
  expect(payload.get("message")).toBe("This is a synthetic test message.");
  expect(payload.get("consent")).toBe("yes");
  expect(payload.get("_honey")).toBe("");
  expect(payload.has("_captcha")).toBe(false);
  await expect(page.getByRole("heading", { name: "Test relay accepted the message" })).toBeVisible();
});
