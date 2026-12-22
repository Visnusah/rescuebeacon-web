/** Response shapes of the API's /v1/staff endpoints (apps/api/src/staff.ts). */

export type StaffRole = 'shop_viewer' | 'coordinator' | 'admin';
export type Role = StaffRole | 'traveler';
export type Level = 'green' | 'yellow' | 'orange' | 'red';

export interface Staff {
  readonly id: string;
  readonly fullName: string;
  readonly email: string;
  readonly role: StaffRole;
  readonly checkpointAssigned: string | null;
}

export interface Stop {
  readonly id: string;
  readonly label: string;
  readonly name: string;
  readonly lat: number;
  readonly lng: number;
  readonly etaISO: string | null;
  readonly checkedInAt: string | null;
  readonly membersPresent: number | null;
}

export interface CheckIn {
  readonly checkpointId: string;
  readonly at: string;
  readonly membersPresent: number;
  readonly membersDeclared: number;
  readonly direction: string;
  readonly batteryPct: number | null;
}

export interface SearchArea {
  readonly polygon: readonly (readonly [number, number])[];
  readonly nearKm: number;
  readonly farKm: number;
  readonly fromName: string;
  readonly toName: string | null;
}

export interface Live {
  readonly level: Level;
  readonly reason:
    | 'on_schedule'
    | 'late_transit'
    | 'low_battery_silence'
    | 'ok_ping_received'
    | 'manual_sos'
    | 'all_checkpoints_done';
  readonly overdueMinutes: number;
  readonly stops: readonly Stop[];
  readonly nextStopId: string | null;
  readonly nextEtaISO: string | null;
  readonly returning: boolean;
  readonly lastSeen: { readonly stopId: string; readonly at: string };
  readonly batteryPct: number | null;
  readonly checkIns: readonly CheckIn[];
  readonly splits: readonly {
    readonly atCheckpointId: string;
    readonly at: string;
    readonly names: readonly string[];
  }[];
  readonly sos: { readonly at: string; readonly headcount: number | null } | null;
  readonly search: SearchArea | null;
}

export interface Group {
  readonly trekId: string;
  readonly status: 'active' | 'completed';
  readonly groupCode: string;
  readonly leaderName: string;
  readonly members: readonly {
    readonly name: string;
    readonly role: string;
    readonly hasApp: boolean;
  }[];
  readonly hikerCount: number;
  readonly routeId: string;
  readonly routeName: string;
  readonly startedAt: string;
  readonly planVersion: number;
  readonly lastSyncedAt: string | null;
  readonly completedAt: string | null;
  readonly handling: { readonly kind: LogKind; readonly byName: string; readonly at: string } | null;
  readonly sighting: {
    readonly checkpointName: string;
    readonly headcount: number;
    readonly byName: string;
    readonly at: string;
  } | null;
  readonly closedByStaff: {
    readonly byName: string;
    readonly reason: string;
    readonly at: string;
  } | null;
  readonly live: Live | null;
}

export type LogKind =
  | 'sighting'
  | 'contacted'
  | 'note'
  | 'verified_safe'
  | 'search_dispatched'
  | 'closed'
  | 'reopened';

export interface LogEntry {
  readonly id: string;
  readonly kind: LogKind;
  readonly text: string;
  readonly headcount: number | null;
  readonly checkpointName: string | null;
  readonly byName: string;
  readonly at: string;
}

export interface Contact {
  readonly phone: string;
  readonly email: string;
  readonly bloodType: string | null;
  readonly medicalNotes: string | null;
  readonly altitudeExperience: string;
  readonly emergencyContact: {
    readonly nameAndRelation: string;
    readonly phone: string;
    readonly email: string;
  } | null;
}

export interface GroupDetail {
  readonly group: Group;
  readonly contact: Contact | null;
  readonly contactHidden: boolean;
  readonly log: readonly LogEntry[];
}

export type Difficulty = 'easy' | 'moderate' | 'challenging' | 'alpine';

export interface Checkpoint {
  readonly id: string;
  readonly name: string;
  readonly lat: number;
  readonly lng: number;
  readonly elevationM: number;
  readonly isOvernightStop: boolean;
  readonly order: number;
  readonly qrCodePayload: string;
  readonly manualCode: string;
}

export interface TrailRoute {
  readonly id: string;
  readonly name: string;
  readonly region: string;
  readonly difficulty: Difficulty;
  readonly totalDistanceKm: number;
  readonly maxElevationM: number;
  readonly published: boolean;
  readonly checkpoints: readonly Checkpoint[];
  readonly activeGroups?: number;
}

export interface RoutesResponse {
  readonly routes: readonly TrailRoute[];
  readonly officers: readonly { readonly name: string; readonly checkpointId: string }[];
}

export interface Station {
  readonly id: string;
  readonly name: string;
  readonly region: string;
  readonly qrCodePayload: string;
  readonly manualCode: string;
  readonly elevationM: number;
  readonly routeIds: readonly string[];
}

export interface Person {
  readonly id: string;
  readonly fullName: string;
  readonly email: string;
  readonly emailVerified: boolean;
  readonly role: Role;
  readonly checkpointAssigned: string | null;
  readonly suspended: boolean;
  readonly createdAt: string;
}

export interface Invite {
  readonly id: string;
  readonly email: string;
  readonly fullName: string;
  readonly role: StaffRole;
  readonly checkpointAssigned: string | null;
  readonly invitedBy: string;
  readonly createdAt: string;
}

export interface AuditEntry {
  readonly id: string;
  readonly action: string;
  readonly target: string;
  readonly byName: string;
  readonly at: string;
}

/** What an import did, or would do when only checked. */
export interface ImportReport {
  readonly added: readonly string[];
  readonly replaced: readonly string[];
  readonly skipped: readonly { readonly name: string; readonly reason: string }[];
  readonly problems: readonly { readonly line: number; readonly message: string }[];
}
