// Metadata of the current response. Attendance remains solely in Guest.status.
export interface RsvpDetails {
  readonly age: number | null;
  readonly dietary: string;
  readonly recordedAt: string;
  readonly source: "invitation" | "administrative";
}
