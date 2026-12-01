import type { AttendanceStatus } from "../domain/guests/types";

export const attendanceLabels: Record<AttendanceStatus, string> = {
  pending: "In attesa",
  attending: "Presente",
  declined: "Assente",
};
