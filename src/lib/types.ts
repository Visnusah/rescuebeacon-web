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
  /** null = nobody has said whether check-ins can leave from here. */
  readonly hasInternet: boolean | null;
}

export interface CheckIn {
  readonly checkpointId: string;
  readonly at: string;
  readonly membersPresent: number;
  readonly membersDeclared: number;
  readonly direction: string;
  readonly batteryPct: number | null;
}

type Polygon = readonly (readonly [number, number])[];

export interface SearchArea {
  readonly polygon: Polygon;
  /** Half of the chance, packed into the shortest stretch. */
  readonly first: { readonly polygon: Polygon; readonly nearKm: number; readonly farKm: number } | null;
  readonly nearKm: number;
  readonly farKm: number;
  readonly fromName: string;
  readonly toName: string | null;
  readonly source: ForecastSource;
}

/** `formula` = the built-in rule, used while the forecast service can't be reached. */
export type ForecastSource = 'model' | 'formula';

export interface Forecast {
  readonly source: ForecastSource;
  readonly departureISO: string;
  readonly earliestISO: string;
  readonly expectedISO: string;
  readonly latestISO: string;
  readonly checkAtISO: string;
  /** null = no automatic point for sending a team on this leg. */
  readonly sendTeamAtISO: string | null;
  readonly km: number;
  readonly nextHasInternet: boolean | null;
  /** False for stretches so long that nobody walks them in one go. */
  readonly reliable: boolean;
}

/** Why a late group is silent, as chances that add up to 1. */
export interface Causes {
  readonly trouble: number;
  readonly stillWalking: number;
  readonly messageOnTheWay: number;
  readonly phonesOff: number;
}

export interface Live {
  readonly level: Level;
  readonly reason:
    | 'on_schedule'
    | 'late_transit'
    | 'ok_ping_received'
    | 'manual_sos'
    | 'all_checkpoints_done';
  /** Minutes past the latest usual arrival. */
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
  /** null after the last checkpoint. */
  readonly forecast: Forecast | null;
  readonly causes: Causes | null;
  readonly advice: 'check_on_group' | 'send_team' | null;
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

export type AlertStep = 'check_on_group' | 'send_team' | 'sos';

export interface GroupAlert {
  readonly id: string;
  readonly step: AlertStep;
  readonly legName: string;
  readonly lateMin: number;
  readonly source: ForecastSource;
  readonly at: string;
  readonly arrivedAt: string | null;
}

export interface GroupsResponse {
  readonly groups: readonly Group[];
  readonly model: { readonly up: boolean; readonly since: string | null };
}

export interface GroupDetail {
  readonly group: Group;
  readonly alerts: readonly GroupAlert[];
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
  readonly hasInternet: boolean | null;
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
  /** The walk into each checkpoint after the first; only in the route list. */
  readonly legs?: readonly RouteLeg[];
  readonly activeGroups?: number;
}

export interface RouteLeg {
  readonly km: number;
  readonly fromMin: number;
  readonly toMin: number;
  /** Too far to walk in one go, so its arrival times are only rough. */
  readonly long: boolean;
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

/** A finished leg: what was forecast when the group set off, and what happened. */
export interface FinishedLeg {
  readonly id: string;
  readonly routeName: string;
  readonly legName: string;
  readonly departedAt: string;
  readonly earliestMin: number;
  readonly expectedMin: number;
  readonly latestMin: number;
  readonly actualMin: number;
  readonly source: ForecastSource;
}

/** Test results written by apps/ml next to the model it serves. */
export interface ModelCard {
  readonly trainedOn: string;
  readonly learnedHikes: number;
  readonly learnedHikers: number;
  readonly testHikes: number;
  readonly testHikers: number;
  readonly transit: {
    readonly typicalErrorMin: number;
    readonly insideRangePct: number;
    readonly oldRuleErrorMin: number;
  };
  readonly detector: {
    readonly falsePer100Treks: number;
    readonly oldRuleFalsePer100Treks: number;
    readonly hoursToNotice: number;
    readonly oldRuleHoursToNotice: number;
    /** Groups in trouble that were flagged at all, within two days. */
    readonly caughtPct: number;
    readonly oldRuleCaughtPct: number;
    readonly hoursToNoticeOnline: number;
    readonly hoursToNoticeOffline: number;
  };
  readonly zone: {
    readonly sosHoldsPct: number;
    readonly sosShareOfLegPct: number;
    readonly silentHoldsPct: number;
    readonly silentShareOfLegPct: number;
    readonly sosOldHoldsPct: number;
    readonly sosOldShareOfLegPct: number;
    readonly silentOldHoldsPct: number;
    readonly silentOldShareOfLegPct: number;
  };
}

export interface ModelReport {
  readonly service: { readonly up: boolean; readonly version: string | null; readonly since: string | null };
  readonly card: ModelCard | null;
  readonly live: {
    readonly legs: number;
    readonly typicalErrorMin: number | null;
    readonly insideRangePct: number | null;
    readonly formulaPct: number | null;
    readonly recent: readonly FinishedLeg[];
  };
  readonly alerts: readonly { readonly step: AlertStep; readonly count: number; readonly arrived: number }[];
}
