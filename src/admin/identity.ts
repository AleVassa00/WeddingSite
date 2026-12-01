import type { Couple, EventDate } from "../domain/wedding/types";

export interface AdminIdentity {
  readonly couple: Couple;
  readonly date: EventDate | null;
}
