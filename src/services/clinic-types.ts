export type ClinicFilter = 'ALL' | 'SCHEDULED' | 'COMPLETED' | 'NO_SHOW' | 'CANCELLED' | 'FOLLOW_UP';
export interface ClinicVisit {
  id: string;
  appointmentDateTime: string;
  customerName: string;
  employee: { id: string; fullName: string } | null;
  category: { name: string } | null;
  status: string;
  completedAt: string | null;
  followUpDue: string | null;
  followUpTitle: string | null;
  followUpDoneAt: string | null;
}
export interface ClinicReport {
  timeZone: string;
  services: { id: string; name: string; total: number }[];
  days: { date: string; total: number; completed: number; scheduled: number; noShow: number; cancelled: number }[];
  openTasks: number;
  total: number;
  pageSize: number;
  visits: ClinicVisit[];
}
export type ClinicOutcome = { status: 'NO_SHOW' } | { status: 'COMPLETED'; followUp?: { title: string; due: string } };
