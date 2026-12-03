export type WindowsPowerProfileId =
  | "eco"
  | "balanced"
  | "performance"
  | "maximum";

export type WindowsPowerProfileStatus = {
  active_profile: WindowsPowerProfileId | "original" | null;
  active_scheme_name: string;
  original_plan_name: string;
  original_plan_available: boolean;
  profiles: Array<{
    id: WindowsPowerProfileId;
    name: string;
    description: string;
  }>;
};
