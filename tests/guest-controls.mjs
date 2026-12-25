export async function applyGuestFilters(page, { status, dietary }) {
  const trigger = page.getByRole("button", { name: /^Filtri/ });
  const mobile = await trigger.isVisible();
  if (mobile) await trigger.click();
  const scope = mobile ? page.getByRole("dialog", { name: "Filtri" }) : page;
  if (status) await scope.getByRole("combobox", { name: /^Partecipazione/ }).selectOption(status);
  if (dietary !== undefined) await scope.getByRole("checkbox", { name: "Con esigenze alimentari" }).setChecked(dietary);
  if (mobile) await scope.getByRole("button", { name: "Applica filtri" }).click();
}
