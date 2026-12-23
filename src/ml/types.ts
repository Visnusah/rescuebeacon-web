/** Shapes of the files that apps/ml/pipeline/20_export_dashboard.py writes to ./data. */
export type Fitness = 'casual' | 'steady' | 'fast';

export interface Leg {
  readonly km: number;
  readonly fromM: number;
  readonly toM: number;
  /** Hour of the day the group sets off, 7.5 = 07:30. */
  readonly startHour: number;
}
export interface WalkedLeg extends Leg {
  readonly minutes: number;
}

/** One boosted-tree ensemble. Nodes lie in reading order: the left child is always the next node. */
export interface Trees {
  readonly base: number;
  readonly shift: number;
  readonly starts: readonly number[];
  /** Index into `features`, or -1 for a leaf. */
  readonly feature: readonly number[];
  /** The threshold of a split, or the value of a leaf. */
  readonly value: readonly number[];
  /** The right child, counted from the start of its tree. */
  readonly right: readonly number[];
  readonly missingLeft: readonly number[];
}

export interface ModelFile {
  readonly version: string;
  readonly features: readonly string[];
  readonly quantiles: readonly number[];
  readonly glm: { readonly intercept: number; readonly coef: readonly number[] };
  readonly trees: readonly Trees[];
  readonly detector: {
    readonly incident: number;
    readonly quiet: number;
    readonly lowBattery: number;
    readonly lowBatteryRisk: number;
    readonly thresholds: { readonly check_on_group: number; readonly send_team: number };
    readonly calibration: { readonly x: readonly number[]; readonly y: readonly number[] };
    readonly gatewayShare: number;
    /** Delivery delays in minutes; null = never delivered. */
    readonly online: readonly (number | null)[];
    readonly offline: Readonly<Record<string, readonly (number | null)[]>>;
  };
  readonly zone: { readonly mass: { readonly silent: number; readonly sos: number }; readonly stopShare: number };
}

type Column = readonly number[];
export interface RealLegs {
  readonly hike: Column;
  readonly leg: Column;
  /** 0 = same regions as training, 1 = regions held back, 2 = Himalaya. */
  readonly area: Column;
  readonly km: Column;
  readonly from_m: Column;
  readonly to_m: Column;
  readonly top_m: Column;
  readonly hour: Column;
  readonly minutes: Column;
  readonly known10: Column;
  readonly known50: Column;
  readonly known90: Column;
  readonly live10: Column;
  readonly live50: Column;
  readonly live90: Column;
  readonly tobler: Column;
  readonly app: Column;
}
export type SimulatedLegs = Omit<RealLegs, 'area' | 'known10' | 'known50' | 'known90'> & {
  readonly size: Column;
  readonly fitness: Column;
};

export type IncidentKind = 'injury' | 'immobile' | 'wrong_turn' | 'phone_failure' | 'none';
/** A simulated leg to replay. Times are minutes after the group set off; null = never. */
export interface Incident extends Leg {
  readonly kind: IncidentKind;
  readonly route: string;
  readonly groupSize: number;
  readonly fitness: Fitness;
  readonly phones: number;
  readonly battery: number;
  readonly online: boolean;
  readonly earlier: readonly WalkedLeg[];
  readonly happenedAt: number | null;
  readonly happenedShare: number | null;
  readonly arrivedAt: number | null;
  readonly heardAt: number | null;
}

export interface LegsFile {
  readonly real: RealLegs;
  readonly simulated: SimulatedLegs;
  readonly incidents: readonly Incident[];
}

export interface Stop {
  readonly name: string;
  readonly m: number;
  readonly sleep: boolean;
}
export interface NepalRoute {
  readonly id: string;
  readonly name: string;
  readonly region: string;
  readonly stops: readonly Stop[];
  /** Trail length of each leg between two stops. */
  readonly km: readonly number[];
}

export type Verdict = 'met' | 'missed' | 'partly';
export interface Target {
  readonly id: string;
  readonly model: string;
  readonly simulated: boolean;
  readonly claim: string;
  readonly target: string;
  readonly result: string;
  readonly low: number | null;
  readonly high: number | null;
  readonly verdict: Verdict;
}
export interface AlertPoint {
  readonly rule: 'shipped' | 'detector alone' | 'times average' | 'plan + 30 min';
  readonly setting: number;
  readonly falseAlerts: number;
  /** Median hours from the incident to the alert; null = more than half were never noticed. */
  readonly hours: number | null;
  readonly caught: number;
  readonly hoursOnline: number | null;
  readonly hoursOffline: number | null;
  readonly within3: number;
  readonly within6: number;
  readonly within12: number;
  readonly within24: number;
}
export interface Bin {
  readonly low: number;
  readonly high: number;
  readonly real: number;
  readonly simulated: number;
}

export interface Results {
  readonly generated: string;
  readonly card: {
    readonly learnedHikes: number;
    readonly learnedHikers: number;
    readonly testHikes: number;
    readonly testHikers: number;
  };
  readonly targets: readonly Target[];
  /** What Tobler's formula is multiplied by to fit the training hikes. */
  readonly toblerScale: number;
  readonly m1: {
    readonly models: readonly {
      readonly model: string;
      readonly mae: number;
      readonly mape: number;
      readonly bias: number;
      readonly coverage: number | null;
      readonly width: number | null;
      readonly known: number;
      readonly fresh: number;
      readonly himalaya: number;
    }[];
    readonly versus: readonly { readonly model: string; readonly versus: string; readonly change: number; readonly low: number; readonly high: number }[];
    readonly bands: readonly { readonly by: string; readonly band: string; readonly legs: number; readonly mae: number; readonly tobler: number; readonly coverage: number }[];
    readonly calibration: Readonly<Record<'known' | 'live', readonly { readonly stated: number; readonly observed: number }[]>>;
    readonly ablations: readonly {
      readonly variant: string;
      readonly real: number;
      readonly realCoverage: number;
      readonly simulated: number;
      readonly simulatedCoverage: number;
    }[];
    readonly shap: readonly { readonly feature: string; readonly effect: number }[];
    readonly fairness: readonly { readonly data: string; readonly who: string; readonly legs: number; readonly mape: number; readonly late: number; readonly bias: number }[];
    readonly slope: readonly { readonly slope: number; readonly recorded: number; readonly tobler: number }[];
  };
  readonly m2: {
    readonly comparison: readonly {
      readonly method: string;
      readonly falseAlerts: number;
      readonly hours: number;
      readonly caught: number;
      readonly change: number | null;
      readonly low: number | null;
      readonly high: number | null;
    }[];
    readonly curve: readonly AlertPoint[];
    readonly calibration: readonly { readonly predicted: number; readonly observed: number; readonly moments: number }[];
    readonly sensitivity: readonly { readonly assumption: string; readonly method: string; readonly change: number; readonly falseAlerts: number; readonly caught: number }[];
    readonly kinds: readonly { readonly method: string; readonly kind: string; readonly hours: number | null; readonly caught: number }[];
  };
  readonly m3: {
    readonly zones: readonly { readonly situation: 'sos' | 'silent'; readonly zone: string; readonly holds: number; readonly share: number; readonly km: number }[];
    readonly byTime: readonly { readonly situation: 'sos' | 'silent'; readonly band: string; readonly cases: number; readonly holds: number; readonly share: number }[];
  };
  readonly m4: {
    readonly hours: readonly number[];
    readonly online: readonly number[];
    /** By trail traffic and phones in the group, for example "medium|2". */
    readonly offline: Readonly<Record<string, readonly number[]>>;
    readonly sensitivity: readonly { readonly change: string; readonly within6: number; readonly within24: number }[];
  };
  readonly data: {
    readonly funnel: readonly { readonly outcome: string; readonly tracks: number }[];
    readonly splits: readonly { readonly split: string; readonly hikers: number; readonly hikes: number; readonly legs: number; readonly top: number }[];
    readonly real: { readonly hikes: number; readonly legs: number; readonly hikers: number; readonly over3500: number };
    readonly simulated: { readonly treks: number; readonly legs: number; readonly routes: number; readonly over3500: number };
    readonly topAltitude: readonly Bin[];
    readonly minutes: readonly Bin[];
    readonly length: readonly Bin[];
  };
}
