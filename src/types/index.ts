export type Role = "STARTUP" | "INVESTOR" | "ADMIN";
export type VerificationStatus = "PENDING" | "VERIFIED" | "REJECTED";
export type RequestStatus = "PENDING" | "APPROVED" | "REJECTED";
export type MilestoneStatus = "IN_PROGRESS" | "COMPLETED";
export type MeetingStatus = "SCHEDULED" | "COMPLETED" | "CANCELLED";
export type ReportStatus = "PENDING" | "RESOLVED";

export interface JWTPayload {
  userId: string;
  email: string;
  role: Role;
}

export interface UserProfile {
  id: string;
  email: string;
  role: Role;
  startup?: any;
  investor?: any;
}

export interface ToastMessage {
  id: string;
  title: string;
  message: string;
  type: "success" | "warning" | "error" | "info";
}

export interface GeoMatchFactors {
  locationMatch: boolean;
  locationScore: number;
  industryMatch: boolean;
  industryScore: number;
  fundingAmountMatch: boolean;
  fundingAmountScore: number;
  stageMatch: boolean;
  stageScore: number;
}

export interface ReadinessBreakdown {
  teamQuality: number;
  marketPotential: number;
  productMaturity: number;
  revenueGrowth: number;
  profileCompleteness: number;
  verificationStatusScore: number;
}

export interface EligibilityResult {
  eligibilityScore: number;
  recommendedFunding: "Angel Funding" | "Seed Funding" | "Series A Readiness" | "Pre-Seed Baseline";
  suggestions: string[];
}

export interface ScamAnalysisResult {
  trustScore: number;
  riskLevel: "LOW" | "MEDIUM" | "HIGH";
  flags: string[];
}

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  reason?: string;
  matchedFields: string[];
}

export interface DocumentAnalysisResult {
  verified: boolean;
  score: number;
  confidence: "HIGH" | "MEDIUM" | "LOW";
  flags: string[];
}
