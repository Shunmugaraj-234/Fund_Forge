import { GeoMatchEngine } from "@/lib/engines/geomatch";
import { ScamDetectionEngine } from "@/lib/engines/scam";
import { ReadinessEngine } from "@/lib/engines/readiness";
import { pubsub, EVENTS } from "@/lib/graphql/pubsub";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { verifyAccessTokenFromSupabase } from "@/lib/authSupabase";

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "";

function isAdminEmail(email: string | undefined | null) {
  if (!ADMIN_EMAIL) return true;
  return (email || "").toLowerCase() === ADMIN_EMAIL.toLowerCase();
}

function normalizeRole(role: any): "STARTUP" | "INVESTOR" | "ADMIN" {
  const r = String(role || "").toLowerCase();
  if (r === "startup") return "STARTUP";
  if (r === "investor") return "INVESTOR";
  if (r === "admin") return "ADMIN";
  // fallback
  return "INVESTOR";
}

async function getStartupByProfileId(profileId: string) {
  const { data, error } = await supabaseAdmin
    .from("startups")
    .select("*")
    .eq("profile_id", profileId)
    .maybeSingle();
  if (error) return null;
  return data;
}

async function getInvestorByProfileId(profileId: string) {
  const { data, error } = await supabaseAdmin
    .from("investors")
    .select("*")
    .eq("profile_id", profileId)
    .maybeSingle();
  if (error) return null;
  return data;
}

export const resolversSupabase = {
  Query: {
    me: async (_: any, __: any, context: any) => {
      if (!context.user) return null;

      const profile = await supabaseAdmin
        .from("profiles")
        .select("id, role, email, full_name, verified, created_at, updated_at")
        .eq("id", context.user.userId)
        .maybeSingle();

      // Map to existing GraphQL User shape
      if (!profile?.data) return null;
      const p = profile.data;

      const startup = p.role === "startup" ? await getStartupByProfileId(p.id) : null;
      const investor = p.role === "investor" ? await getInvestorByProfileId(p.id) : null;

      return {
        id: p.id,
        email: p.email,
        role: normalizeRole(p.role),
        startup,
        investor,
        createdAt: new Date(p.created_at).toISOString(),
      };
    },

    startup: async (_: any, { id }: { id: string }) => {
      const { data, error } = await supabaseAdmin
        .from("startups")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error || !data) return null;

      // Minimal hydration (other fields resolved by GraphQL relations via separate queries if needed)
      return {
        ...data,
        userId: data.profile_id,
        createdAt: new Date(data.created_at).toISOString(),
        eligibilityScore: data.readiness_score,
        readinessScore: data.readiness_score,
        trustScore: data.trust_score,
        verificationStatus: "pending",
        riskLevel: "LOW",
      };
    },

    investor: async (_: any, { id }: { id: string }) => {
      const { data, error } = await supabaseAdmin
        .from("investors")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error || !data) return null;
      return {
        ...data,
        userId: data.profile_id,
        createdAt: new Date(data.created_at).toISOString(),
        verificationStatus: "pending",
        trustScore: 0,
        riskLevel: "LOW",
        portfolioCompanies: [],
        investmentHistory: "",
      };
    },

    startups: async (_: any, { industry, country, minReadiness }: any) => {
      let query = supabaseAdmin.from("startups").select("*");
      if (industry) query = query.ilike("industry", `%${industry}%`);
      if (minReadiness !== undefined && minReadiness !== null) {
        query = query.gte("readiness_score", Number(minReadiness));
      }

      // country requires join; we keep simple (return all if not provided)
      const { data, error } = await query.limit(50);
      if (error || !data) return [];
      return data.map((d: any) => ({
        ...d,
        userId: d.profile_id,
        createdAt: new Date(d.created_at).toISOString(),
        eligibilityScore: d.readiness_score,
        readinessScore: d.readiness_score,
        trustScore: d.trust_score,
        riskLevel: "LOW",
        verificationStatus: "pending",
        fundingRequests: [],
        milestones: [],
        documents: [],
        ratings: [],
      }));
    },

    investors: async () => {
      const { data, error } = await supabaseAdmin.from("investors").select("*").limit(50);
      if (error || !data) return [];
      return data.map((d: any) => ({
        ...d,
        userId: d.profile_id,
        createdAt: new Date(d.created_at).toISOString(),
        verificationStatus: "pending",
        trustScore: 0,
        riskLevel: "LOW",
        portfolioCompanies: [],
        investmentHistory: "",
        ratings: [],
      }));
    },

    fundingRequests: async () => {
      const { data, error } = await supabaseAdmin
        .from("funding_requests")
        .select("* , startups(profile_id, startup_name, industry)")
        .limit(100);
      if (error || !data) return [];
      return data.map((d: any) => ({
        id: d.id,
        startupId: d.startup_id,
        amount: Number(d.amount_requested),
        purpose: d.purpose,
        equityOffered: Number(d.equity_offered),
        pitchDeckUrl: null,
        status: d.status,
        createdAt: new Date(d.created_at).toISOString(),
        startup: d.startups
          ? {
              id: d.startup_id,
              userId: d.startups.profile_id,
              name: d.startups.startup_name,
              industry: d.startups.industry,
            }
          : null,
      }));
    },

    geoMatches: async (_: any, { startupId, investorId }: any, context: any) => {
      if (!context.user) throw new Error("Unauthorized");

      // load single or all
      const startupRows = startupId
        ? await supabaseAdmin.from("startups").select("*").eq("id", startupId).maybeSingle().then(r => r.data)
        : await supabaseAdmin.from("startups").select("*").limit(200).then(r => r.data || []);

      const investorRows = investorId
        ? await supabaseAdmin.from("investors").select("*").eq("id", investorId).maybeSingle().then(r => r.data)
        : await supabaseAdmin.from("investors").select("*").limit(200).then(r => r.data || []);

      const startups = Array.isArray(startupRows) ? startupRows : startupRows ? [startupRows] : [];
      const investors = Array.isArray(investorRows) ? investorRows : investorRows ? [investorRows] : [];

      const computed: any[] = [];

      for (const st of startups) {
        for (const inv of investors) {
          const { data: reqs } = await supabaseAdmin
            .from("funding_requests")
            .select("* ")
            .eq("startup_id", st.id)
            .limit(1);
          const req = reqs && reqs.length ? reqs[0] : null;

          const { score, factors } = GeoMatchEngine.calculateScore(
            {
              industry: st.industry,
              locationCountry: "",
              locationState: "",
              locationCity: "",
              fundingStage: st.funding_stage,
              revenue: Number(st.revenue),
              pitchDeckUrl: null,
            },
            {
              preferredRegions: inv.preferred_locations,
              preferredIndustries: inv.preferred_industries,
              investmentRangeMin: Number(inv.investment_min),
              investmentRangeMax: Number(inv.investment_max),
              investmentHistory: "",
              locationCity: "",
              locationState: "",
            },
            req
          );

          computed.push({
            id: `match-${st.id}-${inv.id}`,
            startupId: st.id,
            investorId: inv.id,
            startup: {
              id: st.id,
              userId: st.profile_id,
              name: st.startup_name,
              industry: st.industry,
            },
            investor: {
              id: inv.id,
              userId: inv.profile_id,
              name: inv.organization,
              organization: inv.organization,
            },
            score,
            factors: JSON.stringify(factors),
            createdAt: new Date().toISOString(),
          });
        }
      }

      return computed.sort((a, b) => b.score - a.score);
    },

    smartRecommendations: async (_: any, __: any, context: any) => {
      if (!context.user) throw new Error("Unauthorized");
      if (context.user.role !== "INVESTOR") return [];

      const investor = await getInvestorByProfileId(context.user.userId);
      if (!investor) return [];

      const { data: startups } = await supabaseAdmin.from("startups").select("*").limit(100);
      if (!startups) return [];

      const items = startups.map((st: any) => {
        const { score } = GeoMatchEngine.calculateScore(
          {
            industry: st.industry,
            locationCountry: "",
            locationState: "",
            locationCity: "",
            fundingStage: st.funding_stage,
            revenue: Number(st.revenue),
            pitchDeckUrl
