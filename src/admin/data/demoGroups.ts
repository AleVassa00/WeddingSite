import type { Group } from "../../domain/groups/types";
import type { Guest } from "../../domain/guests/types";

export function createDemoGroups(): readonly Group[] {
  return [
    { id: "demo-group-1", name: "Famiglie · esempio", parentGroupId: null },
    { id: "demo-group-2", name: "Nucleo Alfa", parentGroupId: "demo-group-1" },
    { id: "demo-group-3", name: "Nucleo Beta", parentGroupId: "demo-group-2" },
    { id: "demo-group-4", name: "Ramo Gamma", parentGroupId: "demo-group-3" },
    { id: "demo-group-5", name: "Ramo Delta", parentGroupId: "demo-group-4" },
    { id: "demo-group-6", name: "Amici · esempio", parentGroupId: null },
    { id: "demo-group-7", name: "Gruppo vuoto · esempio", parentGroupId: null },
  ];
}

export function withDemoMembership(guests: readonly Guest[]): readonly Guest[] {
  const destinations = ["demo-group-1", "demo-group-2", "demo-group-3", "demo-group-4", "demo-group-5", "demo-group-6"];
  return guests.map((guest, index) => ({ ...guest, groupId: index < 24 ? destinations[index % destinations.length] : null }));
}
