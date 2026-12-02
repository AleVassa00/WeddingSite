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
      groupId: null,
    };
  }));
}
