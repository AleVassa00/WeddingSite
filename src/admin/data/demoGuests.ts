import type { Guest } from "../../domain/guests/types";

// Invented names and explicitly demonstrative surnames, never the wedding's guest list.
const firstNames = ["Ada", "Andrea", "Carlo", "Daria", "Élodie", "Francesca", "Giorgio", "Lia", "Marco", "Nadia", "Paolo", "Sofia"];
const lastNames = ["Esempio Alfa", "Esempio Beta", "Esempio Gamma", "Esempio Delta", "Esempio Epsilon",
  "Esempio Zeta", "Esempio Eta", "Esempio Theta", "Esempio Iota", "Esempio Kappa"];

export function createDemoGuests(): readonly Guest[] {
  return lastNames.flatMap((lastName, familyIndex) => firstNames.map((firstName, nameIndex) => {
    const index = familyIndex * firstNames.length + nameIndex;
    return {
      id: `demo-guest-${index + 1}`,
      firstName,
      lastName,
      status: index < 72 ? "attending" : index < 84 ? "declined" : "pending",
      ...(index < 84 && index % 4 !== 3 ? { response: {
        age: index < 72 ? index % 5 === 0 ? null : index % 5 === 1 ? 0 : 20 + index % 50 : null,
        dietary: index < 72 && index % 6 === 0 ? "Esempio alimentare: senza lattosio" : "",
        recordedAt: "2026-12-20T10:30:00.000Z",
        source: index % 2 === 0 ? "invitation" as const : "administrative" as const,
      } } : {}),
      groupId: null,
    };
  }));
}
