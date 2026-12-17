import { expect, test } from "@playwright/test";

test("a visitor can repair a prerequisite, undo and balance without signing in", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem("cookie-consent", "rejected"));
  await page.goto("/demo");
  await expect(page.getByRole("combobox")).toHaveCount(4);
  await page.getByRole("button", { name: "Try a conflict" }).click();
  await expect(page.getByText(/COMP 472 needs COMP 352/)).toBeVisible();
  await page.getByRole("button", { name: "Fix conflict" }).click();
  await expect(page.getByLabel("Term for COMP 472")).toHaveValue("Fall 2027");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("Prerequisite conflict", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await page.getByRole("button", { name: "Balance workload" }).click();
  await expect(page.getByText(/Busiest term ≈ 16 hours/)).toBeVisible();
});

test("chat follows the edited plan and marks old answers", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("cookie-consent", "rejected"));
  await page.route("**/api/demo/chat", async (route) => {
    const request = route.request().postDataJSON();
    expect(request.schedule[3]).toBe("Fall 2026");
    await route.fulfill({
      json: { success: true, payload: { reply: "Check the earlier course." }, error: null },
    });
  });
  await page.goto("/demo");
  await page.getByLabel("Term for COMP 472").selectOption("Fall 2026");
  await page.getByLabel("Ask Compass about this plan").fill("Can I take it now?");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText(/Check the earlier course/)).toBeVisible();
  await page.getByRole("button", { name: "Fix conflict" }).click();
  await expect(page.getByText("Answer for a previous schedule")).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Ask Compass .4 left/)).toBeVisible();
  await expect(page.getByLabel("Term for COMP 472")).toHaveValue("Winter 2027");
});
