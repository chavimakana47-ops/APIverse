import { test, expect } from "@playwright/test";
test.use({ channel: "chrome" });
test("Storefront preview and saved model", async ({ page }) => {
  await page.goto("http://127.0.0.1:4178");
  page.on("pageerror", console.error);
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await expect(page.locator("article")).toHaveCount(2);
  await click("Edit users");
  await click("Save");
  await click("Generate data");
  await expect(page.locator("tbody tr")).toHaveCount(100);
  await page.getByLabel("Table", { exact: true }).selectOption("orders");
  await expect(page.locator("tbody tr")).toHaveCount(500);
  await click("Endpoints");
  await expect(page.locator('a[href$="/users/1/orders"]')).toHaveCount(1);
  await page.getByLabel("Method", { exact: true }).selectOption("POST");
  await page.getByLabel("Resource", { exact: true }).selectOption("orders");
  const input = page.getByLabel("JSON body");
  const valid = await input.inputValue();
  await input.fill("{}");
  await click("Send request");
  await expect(page.locator(".response strong")).toContainText("422");
  await input.fill(valid);
  await click("Send request");
  await expect(page.locator(".response strong")).toContainText("201");
  await click("Data explorer");
  await page.getByLabel("Table", { exact: true }).selectOption("orders");
  await expect(page.locator("tbody tr")).toHaveCount(501);
  await page.getByPlaceholder("Search all fields").fill("501");
  await expect(page.locator("tbody")).toContainText("501");
  await page.reload();
  await expect(page.getByText(/600 seed rows · Generated/)).toBeVisible();
});
test("build a project from scratch", async ({ page }) => {
  page.on("dialog", (d) => d.accept());
  await page.goto("http://127.0.0.1:4178");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("New project");
  await page.getByPlaceholder("Project name").fill("School");
  await click("Create project");
  for (const table of ["teachers", "students"]) {
    await click("Add table");
    await page.getByPlaceholder("products").fill(table);
    await click("Add field");
    await page.getByPlaceholder("Field name").fill("name");
    await page.locator("form select").selectOption("Name");
    await click("Save");
  }
  await click("Relationship");
  await click("Save");
  await click("Generate data");
  await page.getByLabel("Table", { exact: true }).selectOption("students");
  await expect(
    page.getByRole("columnheader", { name: "teacherId" }),
  ).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(100);
});
