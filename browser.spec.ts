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
test("field constraints, many-to-many and both chaos modes", async ({
  page,
}) => {
  page.on("dialog", (d) => d.accept());
  await page.goto("http://127.0.0.1:4178");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await expect(page.locator("article").first()).toBeVisible();
  await click("New project");
  await page.getByPlaceholder("Project name").fill("Advanced");
  await click("Create project");
  for (const name of ["teams", "players"]) {
    await click("Add table");
    await page.getByPlaceholder("products").fill(name);
    await click("Add field");
    await page.getByPlaceholder("Field name").fill("score");
    await page.locator("form select").selectOption("Integer");
    await page.locator("summary").click();
    await page.getByLabel("min", { exact: true }).fill("10");
    await page.getByLabel("max", { exact: true }).fill("500");
    await page.getByLabel("unique", { exact: true }).check();
    await click("Save");
  }
  await click("Relationship");
  await page.getByLabel("Relationship type").selectOption("M:N");
  await click("Save");
  await click("Generate data");
  await expect(page.locator("tbody tr")).toHaveCount(100);
  await click("Chaos Mode");
  await page
    .getByRole("combobox", { name: "Table", exact: true })
    .selectOption("players");
  await click("Run checks");
  await expect(page.getByText("9 of 9 checks passed")).toBeVisible({
    timeout: 30000,
  });
  await page.getByLabel("Test mode").selectOption("inject");
  await page.getByLabel("Requests").selectOption("1");
  await click("Simulate");
  await expect(page.getByText("Simulated", { exact: true })).toBeVisible();
  await page
    .getByRole("combobox", { name: "Fault", exact: true })
    .selectOption("timeout");
  await click("Simulate");
  await expect(
    page.getByRole("cell", { name: "Timeout", exact: true }),
  ).toHaveCount(2);
});
test("publish a response, run a saved scenario and reload analytics", async ({
  page,
}) => {
  page.on("dialog", (d) => d.accept());
  await page.goto("http://127.0.0.1:4178");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await expect(page.locator("article").first()).toBeVisible();
  await click("New project");
  await page.getByPlaceholder("Project name").fill("Studio demo");
  await click("Create project");
  await click("Add table");
  await page.getByPlaceholder("products").fill("items");
  await click("Save");
  await click("Generate data");
  await expect(page.locator("tbody tr")).toHaveCount(100);
  await click("Test studio");
  await page.getByLabel("Envelope key").fill("data");
  await click("Apply response");
  await expect(page.getByText(/Response published/)).toBeVisible({
    timeout: 12000,
  });
  await click("Create scenario from preview");
  await page.getByLabel("Required response path").fill("data.0.id");
  await click("Save scenario");
  await click("Run all");
  await expect(
    page.getByRole("cell", { name: "Pass", exact: true }),
  ).toBeVisible({ timeout: 12000 });
  await page.reload();
  await expect(page.getByText(/seed rows · Generated/)).toBeVisible({
    timeout: 12000,
  });
  await click("Test studio");
  await click("Analytics");
  await expect(
    page.getByRole("cell", { name: "Pass", exact: true }),
  ).toBeVisible();
  await click("Data explorer");
  await expect(page.locator("tbody tr")).toHaveCount(100);
});
