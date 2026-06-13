import { GeoMatchEngine } from "@/lib/engines/geomatch";
import { ScamDetectionEngine } from "@/lib/engines/scam";
import { ReadinessEngine } from "@/lib/engines/readiness";
import { pubsub, EVENTS } from "@/lib/graphql/pubsub";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "";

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
        .select("*, profiles(*)")
        .eq("id", id)
        .maybeSingle();
      if (error || !data) return null;
      return mapStartup(data, data.profiles);
    },

    investor: async (_: any, { id }: { id: string }) => {
      const { data, error } = await supabaseAdmin
        .from("investors")
        .select("*, profiles(*)")
        .eq("id", id)
        .maybeSingle();
      if (error || !data) return null;
      return mapInvestor(data, data.profiles);
    },

    startups: async (_: any, { industry, country, minReadiness }: any) => {
      let query = supabaseAdmin.from("startups").select("*, profiles(*)");
      if (industry) query = query.ilike("industry", `%${industry}%`);
      if (minReadiness !== undefined && minReadiness !== null) {
        query = query.gte("readiness_score", Number(minReadiness));
      }

      const { data, error } = await query.limit(50);
      if (error || !data) return [];
      return data.map((d: any) => mapStartup(d, d.profiles));
    },

    investors: async () => {
      const { data, error } = await supabaseAdmin.from("investors").select("*, profiles(*)").limit(50);
      if (error || !data) return [];
      return data.map((d: any) => mapInvestor(d, d.profiles));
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
      if (!context.user || context.user.role !== "INVESTOR") return [];

      const investor = await getInvestorByProfileId(context.user.userId);
      if (!investor) return [];

      const { data: startups } = await supabaseAdmin.from("startups").select("*").limit(100);
      if (!startups) return [];

      const items = await Promise.all(startups.map(async (st: any) => {
        const { data: reqs } = await supabaseAdmin.from("funding_requests").select("*").eq("startup_id", st.id).limit(1).then((r) => ({ data: r.data || [] }));
        const fundingRequest = reqs[0];
        const req = fundingRequest
          ? {
              amount: toNumber(fundingRequest.amount_requested),
              equityOffered: toNumber(fundingRequest.equity_offered),
            }
          : undefined;
        const { score } = GeoMatchEngine.calculateScore(
          {
            industry: st.industry || "SaaS",
            locationCountry: "",
            locationState: "",
            locationCity: "",
            fundingStage: st.funding_stage || "Seed",
            revenue: toNumber(st.revenue, 0),
            pitchDeckUrl: null,
          },
          {
            preferredRegions: toArray(investor.preferred_locations),
            preferredIndustries: toArray(investor.preferred_industries),
            investmentRangeMin: toNumber(investor.investment_min, 0),
            investmentRangeMax: toNumber(investor.investment_max, 0),
            investmentHistory: investor.investment_history || "",
            locationCity: "",
            locationState: "",
          },
          req
        );
        return {
          st: mapStartup(st),
          score,
        };
      }));

      return items.sort((a, b) => b.score - a.score).map((x) => x.st);
    },

    adminAnalytics: async (_: any, __: any, context: any) => {
      if (!isAdmin(context)) throw new Error("Forbidden");

      const [startups, investors, meetings, fundingRequests, documents, verifications, profiles] = await Promise.all([
        supabaseAdmin.from("startups").select("*, profiles(verified)").limit(1000),
        supabaseAdmin.from("investors").select("*, profiles(verified)").limit(1000),
        supabaseAdmin.from("meetings").select("*", { count: "exact", head: true }),
        supabaseAdmin.from("funding_requests").select("amount_requested"),
        supabaseAdmin.from("documents").select("verification_status"),
        supabaseAdmin.from("verifications").select("status"),
        supabaseAdmin.from("profiles").select("verified"),
      ]);

      const startupRows = startups.data || [];
      const investorRows = investors.data || [];
      const pendingDocs = (documents.data || []).filter((d: any) => d.verification_status === "pending").length;
      const pendingVerifications = (verifications.data || []).filter((v: any) => v.status === "pending").length;
      const unverifiedProfiles = (profiles.data || []).filter((p: any) => !p.verified).length;
      const totalFundingRequested = (fundingRequests.data || []).reduce((sum: number, row: any) => sum + toNumber(row.amount_requested), 0);

      return {
        totalStartups: startupRows.length,
        totalInvestors: investorRows.length,
        totalDeals: meetings.count || 0,
        totalFundingRequested,
        verificationRequestsCount: pendingDocs + pendingVerifications + unverifiedProfiles,
        recentActivities: [
          "BioMax Health requested Series A validation",
          "Marcus Vance completed transaction pipeline review",
          "EcoTrack IoT added milestone: MVP Core Dashboard Complete",
          "Document verification pending: Articles of Incorporation for Startup 1",
        ],
      };
    },

    adminVerifications: async (_: any, __: any, context: any) => {
      if (!isAdmin(context)) throw new Error("Forbidden");

      const [profiles, startups, investors, documents] = await Promise.all([
        supabaseAdmin.from("profiles").select("*").eq("verified", false),
        supabaseAdmin.from("startups").select("*"),
        supabaseAdmin.from("investors").select("*"),
        supabaseAdmin.from("documents").select("*"),
      ]);

      const startupById = new Map((startups.data || []).map((row: any) => [row.profile_id, row]));
      const investorById = new Map((investors.data || []).map((row: any) => [row.profile_id, row]));
      const list: any[] = [];

      for (const profile of profiles.data || []) {
        const startup = startupById.get(profile.id);
        const investor = investorById.get(profile.id);
        if (startup) {
          list.push({
            id: `v-st-${startup.id}`,
            targetId: startup.id,
            targetType: "STARTUP",
            targetName: startup.startup_name,
            status: "PENDING",
            details: `Startup registration check. Reg Number: ${startup.registration_number || startup.id}`,
            createdAt: dateValue(startup.created_at),
          });
        } else if (investor) {
          list.push({
            id: `v-inv-${investor.id}`,
            targetId: investor.id,
            targetType: "INVESTOR",
            targetName: investor.organization,
            status: "PENDING",
            details: `Investor profile verification for ${investor.organization}`,
            createdAt: dateValue(investor.created_at),
          });
        }
      }

      for (const doc of documents.data || []) {
        if (doc.verification_status === "pending") {
          list.push({
            id: `v-doc-${doc.id}`,
            targetId: doc.id,
            targetType: "DOCUMENT",
            targetName: doc.file_url,
            status: "PENDING",
            details: `Document verify. File type: ${doc.file_type}`,
            createdAt: dateValue(doc.created_at),
          });
        }
      }

      return list;
    },

    adminReports: async (_: any, __: any, context: any) => {
      if (!isAdmin(context)) throw new Error("Forbidden");
      const { data, error } = await supabaseAdmin.from("reports").select("*").order("created_at", { ascending: false }).limit(100);
      if (error || !data) return [];
      return data.map(mapReport);
    },

    adminDocuments: async (_: any, __: any, context: any) => {
      if (!isAdmin(context)) throw new Error("Forbidden");
      const { data, error } = await supabaseAdmin.from("documents").select("*").order("created_at", { ascending: false }).limit(100);
      if (error || !data) return [];
      return data.map(mapDocument);
    },

    notifications: async (_: any, __: any, context: any) => {
      if (!context.user) return [];
      const { data, error } = await supabaseAdmin
        .from("notifications")
        .select("*")
        .eq("profile_id", context.user.userId)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error || !data) return [];
      return data.map(mapNotification);
    },

    meetings: async (_: any, __: any, context: any) => {
      if (!context.user) return [];
      const rows =
        context.user.role === "ADMIN"
          ? await supabaseAdmin.from("meetings").select("*, startups(*), investors(*)").order("scheduled_at", { ascending: false }).limit(100).then((r) => r.data || [])
          : context.user.role === "STARTUP"
            ? await getStartupByProfileId(context.user.userId).then((st) => (st ? supabaseAdmin.from("meetings").select("*, startups(*), investors(*)").eq("startup_id", st.id).order("scheduled_at", { ascending: false }).limit(100).then((r) => r.data || []) : []))
            : await getInvestorByProfileId(context.user.userId).then((inv) => (inv ? supabaseAdmin.from("meetings").select("*, startups(*), investors(*)").eq("investor_id", inv.id).order("scheduled_at", { ascending: false }).limit(100).then((r) => r.data || []) : []));
      return rows.map(mapMeeting);
    },
  },

  Mutation: {
    login: async (_: any, { email, password }: { email: string; password: string }) => {
      const { data, error } = await supabaseAdmin.auth.signInWithPassword({ email, password });
      if (error || !data?.user || !data.session) throw new Error(error?.message || "Invalid credentials");
      
      let profile = await getProfile(data.user.id);
      
      // If profile is missing (e.g. registered via Supabase dashboard or interrupted flow), create it
      if (!profile) {
        const metadata = data.user.user_metadata || {};
        const rawRole = metadata.role || "investor";
        const role = String(rawRole).toLowerCase();
        const name = metadata.full_name || email.split('@')[0];
        
        const { data: newProfile, error: profileError } = await supabaseAdmin.from("profiles").insert({
          id: data.user.id,
          role: role,
          email: email.toLowerCase(),
          full_name: name,
          verified: true,
        }).select("*").maybeSingle();
        
        if (profileError || !newProfile) {
          console.error("Failed to auto-create profile:", profileError);
          throw new Error(`Profile not found and could not be created automatically: ${profileError?.message || 'Unknown error'}`);
        }
        profile = newProfile;
      }
      
      const startup = profile.role === "startup" ? await getStartupByProfileId(profile.id) : null;
      const investor = profile.role === "investor" ? await getInvestorByProfileId(profile.id) : null;
      
      return mapAuth(data.session, profile, startup, investor);
    },

    register: async (_: any, { email, password, role, name, detail }: any) => {
      const normalizedRole = normalizeRole(role);
      const roleKey = normalizedRole.toLowerCase();
      if (!["startup", "investor", "admin"].includes(roleKey)) throw new Error("Invalid role");
      if (roleKey === "admin" && (!ADMIN_EMAIL || email.toLowerCase() !== ADMIN_EMAIL.toLowerCase())) throw new Error("Forbidden");

      // Check if email already exists in profiles
      const { data: existingProfile } = await supabaseAdmin.from("profiles").select("id").eq("email", email.toLowerCase()).maybeSingle();
      if (existingProfile) throw new Error("Email already registered");

      const { data: authData, error: authError } = await supabaseAdmin.auth.signUp({
        email,
        password,
        options: { data: { full_name: name, role: roleKey } },
      });
      
      // Handle Supabase Auth errors (like duplicate email if not caught by profile check)
      if (authError) {
        if (authError.message.includes("already registered") || authError.status === 422) {
          throw new Error("This email is already registered. Please try logging in.");
        }
        throw new Error(authError.message || "Registration failed");
      }
      
      if (!authData?.user) throw new Error("Registration failed: No user data returned");

      // Insert profile
      const { error: profileError } = await supabaseAdmin.from("profiles").insert({
        id: authData.user.id,
        role: roleKey,
        email: email.toLowerCase(),
        full_name: name,
        verified: false, // Default to unverified until email is confirmed or admin approves
      });
      if (profileError) throw new Error(`Profile creation failed: ${profileError.message}`);

      let startup: any = null;
      let investor: any = null;
      
      if (normalizedRole === "STARTUP") {
        const { data, error } = await supabaseAdmin.from("startups").insert({
          profile_id: authData.user.id,
          startup_name: name,
          description: "New startup profile.",
          industry: "SaaS",
          funding_stage: "Seed",
          website: "https://fundforge.io",
          team_size: 1,
          founding_year: new Date().getFullYear(),
          revenue: 0,
          readiness_score: 50,
          trust_score: 70
        }).select("*").maybeSingle();
        if (error) throw new Error(`Startup profile creation failed: ${error.message}`);
        startup = data;
      } else if (normalizedRole === "INVESTOR") {
        const { data, error } = await supabaseAdmin.from("investors").insert({
          profile_id: authData.user.id,
          organization: detail,
          bio: "Interested in high-growth startups.",
          preferred_industries: ["SaaS", "AI", "Fintech"],
          preferred_locations: ["USA", "Europe"],
          investment_min: 5000,
          investment_max: 1000000
        }).select("*").maybeSingle();
        if (error) throw new Error(`Investor profile creation failed: ${error.message}`);
        investor = data;
      }

      // If session is present in signUp response, use it. 
      // Otherwise, try to sign in (unless email confirmation is likely required)
      let session = authData.session;
      let requiresConfirmation = !session;

      if (!session) {
        // If no session, it might be because email confirmation is required.
        // We can check if the user is already confirmed (unlikely right after signUp)
        // or just assume confirmation is required if session is null.
        requiresConfirmation = true;
      }

      const profile = await getProfile(authData.user.id);
      return mapAuth(session, profile, startup, investor, requiresConfirmation);
    },

    refreshAuthToken: async (_: any, { refreshToken }: { refreshToken: string }, context: any) => {
      if (!context.user) throw new Error("Unauthorized");
      return { token: context.token, refreshToken, user: context.user };
    },

    createStartupProfile: async (_: any, { input }: any, context: any) => {
      if (!context.user || context.user.role !== "STARTUP") throw new Error("Unauthorized");
      const existing = await getStartupByProfileId(context.user.userId);
      if (existing) throw new Error("Startup profile already exists");
      const data = startupInputToRow(input, context.user.userId);
      const { data: row, error } = await supabaseAdmin.from("startups").insert(data).select("*").maybeSingle();
      if (error || !row) throw new Error(error?.message || "Failed to create startup profile");
      return mapStartup(row);
    },

    updateStartupProfile: async (_: any, { input }: any, context: any) => {
      if (!context.user || context.user.role !== "STARTUP") throw new Error("Unauthorized");
      const existing = await getStartupByProfileId(context.user.userId);
      if (!existing) throw new Error("Startup profile not found");
      const data = startupInputToRow(input, context.user.userId, existing);
      const { data: row, error } = await supabaseAdmin.from("startups").update(data).eq("profile_id", context.user.userId).select("*").maybeSingle();
      if (error || !row) throw new Error(error?.message || "Failed to update startup profile");
      await supabaseAdmin.from("profiles").update({ full_name: data.startup_name }).eq("id", context.user.userId);
      return mapStartup(row);
    },

    createInvestorProfile: async (_: any, { input }: any, context: any) => {
      if (!context.user || context.user.role !== "INVESTOR") throw new Error("Unauthorized");
      const existing = await getInvestorByProfileId(context.user.userId);
      if (existing) throw new Error("Investor profile already exists");
      const data = investorInputToRow(input, context.user.userId);
      const { data: row, error } = await supabaseAdmin.from("investors").insert(data).select("*").maybeSingle();
      if (error || !row) throw new Error(error?.message || "Failed to create investor profile");
      return mapInvestor(row);
    },

    updateInvestorProfile: async (_: any, { input }: any, context: any) => {
      if (!context.user || context.user.role !== "INVESTOR") throw new Error("Unauthorized");
      const existing = await getInvestorByProfileId(context.user.userId);
      if (!existing) throw new Error("Investor profile not found");
      const data = investorInputToRow(input, context.user.userId, existing);
      const { data: row, error } = await supabaseAdmin.from("investors").update(data).eq("profile_id", context.user.userId).select("*").maybeSingle();
      if (error || !row) throw new Error(error?.message || "Failed to update investor profile");
      await supabaseAdmin.from("profiles").update({ full_name: data.organization }).eq("id", context.user.userId);
      return mapInvestor(row);
    },

    createFundingRequest: async (_: any, { amount, purpose, equityOffered }: any, context: any) => {
      const startup = await requireStartup(context);
      const { data, error } = await supabaseAdmin.from("funding_requests").insert({
        startup_id: startup.id,
        amount_requested: Number(amount),
        equity_offered: Number(equityOffered),
        purpose,
        status: "pending",
      }).select("*, startups(*)").maybeSingle();
      if (error || !data) throw new Error(error?.message || "Failed to create funding request");
      return mapFundingRequest(data);
    },

    saveFundingRequest: async (_: any, { fundingRequestId }: { fundingRequestId: string }, context: any) => {
      const investor = await requireInvestor(context);
      const { error: deleteError } = await supabaseAdmin.from("funding_interests").delete().eq("investor_id", investor.id).eq("funding_request_id", fundingRequestId);
      if (deleteError) throw new Error(deleteError.message);
      const { error } = await supabaseAdmin.from("funding_interests").insert({ investor_id: investor.id, funding_request_id: fundingRequestId });
      if (error) throw new Error(error.message);
      return true;
    },

    addMilestone: async (_: any, { title, description, dateAchieved, status }: any, context: any) => {
      const startup = await requireStartup(context);
      const { data, error } = await supabaseAdmin.from("milestones").insert({
        startup_id: startup.id,
        title,
        description,
        achieved_at: dateAchieved ? new Date(dateAchieved).toISOString() : new Date().toISOString(),
      }).select("*").maybeSingle();
      if (error || !data) throw new Error(error?.message || "Failed to add milestone");
      return mapMilestone(data);
    },

    deleteMilestone: async (_: any, { id }: { id: string }, context: any) => {
      const startup = await requireStartup(context);
      const { data, error } = await supabaseAdmin.from("milestones").select("id").eq("id", id).eq("startup_id", startup.id).maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return false;
      const { error: deleteError } = await supabaseAdmin.from("milestones").delete().eq("id", id);
      if (deleteError) throw new Error(deleteError.message);
      return true;
    },

    uploadDocument: async (_: any, { name, fileUrl, fileType }: any, context: any) => {
      const startup = await requireStartup(context);
      const { data, error } = await supabaseAdmin.from("documents").insert({
        startup_id: startup.id,
        file_url: fileUrl,
        file_type: fileType,
        verification_status: "pending",
      }).select("*").maybeSingle();
      if (error || !data) throw new Error(error?.message || "Failed to upload document");
      return mapDocument(data);
    },

    createChatRoom: async (_: any, { startupId, investorId }: any, context: any) => {
      if (!context.user) throw new Error("Unauthorized");
      const existing = await supabaseAdmin.from("conversations").select("*").eq("startup_id", startupId).eq("investor_id", investorId).maybeSingle();
      if (existing.data) return mapChatRoom(existing.data);

      const { data, error } = await supabaseAdmin.from("conversations").insert({ startup_id: startupId, investor_id: investorId }).select("*").maybeSingle();
      if (error || !data) throw new Error(error?.message || "Failed to create chat room");
      return mapChatRoom(data);
    },

    sendMessage: async (_: any, { chatRoomId, text, fileUrl }: any, context: any) => {
      if (!context.user) throw new Error("Unauthorized");
      const room = await getChatRoom(chatRoomId);
      if (!room) throw new Error("Room not found");
      const isParticipant = room.startup?.profile_id === context.user.userId || room.investor?.profile_id === context.user.userId;
      if (!isParticipant) throw new Error("Unauthorized");
      const { data, error } = await supabaseAdmin.from("messages").insert({
        conversation_id: chatRoomId,
        sender_id: context.user.userId,
        content: text,
        attachment_url: fileUrl || null,
      }).select("*").maybeSingle();
      if (error || !data) throw new Error(error?.message || "Failed to send message");
      pubsub.publish(EVENTS.NEW_MESSAGE, { newMessage: mapMessage(data) });
      return mapMessage(data);
    },

    scheduleMeeting: async (_: any, { startupId, investorId, title, description, scheduledAt, meetingLink }: any, context: any) => {
      if (!context.user) throw new Error("Unauthorized");
      const { data, error } = await supabaseAdmin.from("meetings").insert({
        startup_id: startupId,
        investor_id: investorId,
        title,
        description,
        scheduled_at: scheduledAt ? new Date(scheduledAt).toISOString() : new Date().toISOString(),
        status: "scheduled",
        meeting_link: meetingLink || "https://meet.google.com/xyz-qpr-abc",
      }).select("*, startups(*), investors(*)").maybeSingle();
      if (error || !data) throw new Error(error?.message || "Failed to schedule meeting");
      return mapMeeting(data);
    },

    updateMeetingStatus: async (_: any, { id, status }: any, context: any) => {
      if (!context.user) throw new Error("Unauthorized");
      const normalized = String(status).toLowerCase();
      const { data, error } = await supabaseAdmin.from("meetings").update({ status: normalized }).eq("id", id).select("*, startups(*), investors(*)").maybeSingle();
      if (error || !data) throw new Error(error?.message || "Failed to update meeting");
      return mapMeeting(data);
    },

    verifyProfile: async (_: any, { targetId, targetType, status }: any, context: any) => {
      if (!isAdmin(context)) throw new Error("Forbidden");
      if (targetType === "DOCUMENT") return verifyDocumentResolver(null, { documentId: targetId, status, comments: "" }, context);
      const verified = String(status).toUpperCase() === "VERIFIED";
      
      let profileId = targetId;
      if (targetType === "STARTUP") {
        const { data } = await supabaseAdmin.from("startups").select("profile_id").eq("id", targetId).maybeSingle();
        if (data) profileId = data.profile_id;
      } else if (targetType === "INVESTOR") {
        const { data } = await supabaseAdmin.from("investors").select("profile_id").eq("id", targetId).maybeSingle();
        if (data) profileId = data.profile_id;
      }

      const { error } = await supabaseAdmin.from("profiles").update({ verified }).eq("id", profileId);
      if (error) throw new Error(error.message);
      return true;
    },

    verifyDocument: async (_: any, args: any, context: any) => verifyDocumentResolver(null, args, context),

    submitReport: async (_: any, { reportedUserId, reason, details }: any, context: any) => {
      if (!context.user) throw new Error("Unauthorized");
      const { data, error } = await supabaseAdmin.from("reports").insert({
        reporter_id: context.user.userId,
        target_id: reportedUserId,
        reason,
        details,
        status: "pending",
      }).select("*").maybeSingle();
      if (error || !data) throw new Error(error?.message || "Failed to submit report");
      return mapReport(data);
    },

    resolveReport: async (_: any, { reportId }: { reportId: string }, context: any) => {
      if (!isAdmin(context)) throw new Error("Forbidden");
      const { error } = await supabaseAdmin.from("reports").update({ status: "resolved" }).eq("id", reportId);
      if (error) throw new Error(error.message);
      return true;
    },

    submitFeedback: async (_: any, { input }: any, context: any) => {
      if (!context.user) throw new Error("Unauthorized");
      const { data, error } = await supabaseAdmin.from("feedback").insert({
        startup_id: input.startupId,
        investor_id: input.investorId,
        category: String(input.provider || "startup").toLowerCase(),
        comment: JSON.stringify({
          marketPotential: input.marketPotential,
          teamStrength: input.teamStrength,
          productReadiness: input.productReadiness,
          businessModelScore: input.businessModelScore,
          scalability: input.scalability,
          communication: input.communication,
          transparency: input.transparency,
          professionalism: input.professionalism,
          comment: input.comment,
        }),
      }).select("*").maybeSingle();
      if (error || !data) throw new Error(error?.message || "Failed to submit feedback");
      return mapFeedback(data);
    },

    submitRating: async (_: any, { rateeId, score, review }: any, context: any) => {
      if (!context.user) throw new Error("Unauthorized");
      const { data, error } = await supabaseAdmin.from("ratings").upsert({
        reviewer_id: context.user.userId,
        target_id: rateeId,
        score,
        review_type: "rating",
        review,
      }, { onConflict: "reviewer_id,target_id" }).select("*").maybeSingle();
      if (error || !data) throw new Error(error?.message || "Failed to submit rating");
      return mapRating(data);
    },

    markNotificationsRead: async (_: any, __: any, context: any) => {
      if (!context.user) return false;
      const { error } = await supabaseAdmin.from("notifications").update({ read_at: new Date().toISOString() }).eq("profile_id", context.user.userId).is("read_at", null);
      if (error) throw new Error(error.message);
      return true;
    },

    requestPasswordReset: async (_: any, { email }: { email: string }) => {
      const origin = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      await supabaseAdmin.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/reset-password` });
      return true;
    },

    resetPassword: async () => false,

    verifyEmail: async () => true,
  },

  Subscription: {
    newMessage: {
      subscribe: () => pubsub.asyncIterator(EVENTS.NEW_MESSAGE),
      resolve: (payload: any) => payload.newMessage,
    },
    newNotification: {
      subscribe: (_: any, { userId }: { userId: string }) => pubsub.asyncIterator(`${EVENTS.NEW_NOTIFICATION}-${userId}`),
      resolve: (payload: any) => payload.newNotification,
    },
  },
};

function mapAuth(session: any, profile: any, startup?: any | null, investor?: any | null, requiresConfirmation?: boolean) {
  return {
    token: session?.access_token || null,
    refreshToken: session?.refresh_token || null,
    user: profile ? mapUser(profile, startup, investor) : null,
    requiresConfirmation: requiresConfirmation || false,
  };
}

function mapUser(profile: any, startup?: any | null, investor?: any | null) {
  return {
    id: profile.id,
    email: profile.email,
    role: normalizeRole(profile.role),
    startup: startup ? mapStartup(startup, profile) : null,
    investor: investor ? mapInvestor(investor, profile) : null,
    createdAt: dateValue(profile.created_at),
  };
}

function mapStartup(row: any, profile?: any | null): any {
  const p = profile || row.profiles;
  const fundingRequests = (toArray(row.funding_requests) || []).map(mapFundingRequest);
  const milestones = (toArray(row.milestones) || []).map(mapMilestone);
  const documents = (toArray(row.documents) || []).map(mapDocument);
  const readinessScore = toNumber(row.readiness_score, 60);
  const trustScore = toNumber(row.trust_score, 85);
  return {
    id: row.id,
    userId: row.profile_id,
    name: row.startup_name,
    logo: row.logo || null,
    industry: row.industry || "SaaS",
    locationCountry: p?.country || "",
    locationState: p?.state || "",
    locationCity: p?.city || "",
    fundingStage: row.funding_stage || "Seed",
    description: row.description || "",
    website: row.website || "",
    teamSize: toNumber(row.team_size, 1),
    foundingYear: toNumber(row.founding_year, new Date().getFullYear()),
    revenue: toNumber(row.revenue, 0),
    businessModel: row.business_model || "B2B",
    pitchDeckUrl: row.pitch_deck_url || null,
    registrationNumber: row.registration_number || row.id,
    eligibilityScore: readinessScore,
    readinessScore,
    trustScore,
    riskLevel: riskFromScore(trustScore),
    verificationStatus: p?.verified ? "VERIFIED" : "PENDING",
    fundingRequests,
    milestones,
    documents,
    ratings: [],
    createdAt: dateValue(row.created_at),
  };
}

function mapInvestor(row: any, profile?: any | null): any {
  const trustScore = toNumber(row.trust_score, 90);
  return {
    id: row.id,
    userId: row.profile_id,
    name: row.organization,
    organization: row.organization,
    bio: row.bio || "",
    preferredIndustries: toArray(row.preferred_industries),
    investmentRangeMin: toNumber(row.investment_min, 0),
    investmentRangeMax: toNumber(row.investment_max, 0),
    preferredRegions: toArray(row.preferred_locations),
    portfolioCompanies: [],
    investmentHistory: row.investment_history || "",
    trustScore,
    riskLevel: riskFromScore(trustScore),
    verificationStatus: profile?.verified ? "VERIFIED" : "PENDING",
    ratings: [],
    createdAt: dateValue(row.created_at),
  };
}

function mapFundingRequest(row: any): any {
  return {
    id: row.id,
    startupId: row.startup_id,
    amount: toNumber(row.amount_requested, 0),
    purpose: row.purpose || "",
    equityOffered: toNumber(row.equity_offered, 0),
    pitchDeckUrl: null,
    status: normalizeStatus(row.status),
    startup: row.startups ? mapStartup(row.startups) : null,
    createdAt: dateValue(row.created_at),
  };
}

function mapMatch(st: any, inv: any, req: any, score: number, factors: any) {
  return {
    id: `match-${st.id}-${inv.id}`,
    startupId: st.id,
    investorId: inv.id,
    score,
    factors: JSON.stringify(factors),
    startup: mapStartup(st),
    investor: mapInvestor(inv),
    createdAt: new Date().toISOString(),
  };
}

function mapChatRoom(row: any, startup?: any | null, investor?: any | null, latestMessage?: any | null) {
  return {
    id: row.id,
    startupId: row.startup_id,
    investorId: row.investor_id,
    updatedAt: dateValue(row.updated_at || row.created_at),
    startup: startup || (row.startups ? mapStartup(row.startups) : null),
    investor: investor || (row.investors ? mapInvestor(row.investors) : null),
    latestMessage: latestMessage || (row.latest_message ? mapMessage(row.latest_message) : null),
  };
}

function mapMessage(row: any) {
  return {
    id: row.id,
    chatRoomId: row.conversation_id,
    senderId: row.sender_id,
    text: row.content,
    fileUrl: row.attachment_url,
    fileType: null,
    read: Boolean(row.read_at),
    createdAt: dateValue(row.created_at),
  };
}

function mapMeeting(row: any) {
  return {
    id: row.id,
    startupId: row.startup_id,
    investorId: row.investor_id,
    title: row.title || "",
    description: row.description || "",
    scheduledAt: dateValue(row.scheduled_at),
    status: normalizeStatus(row.status),
    meetingLink: row.meeting_link,
    startup: row.startups ? mapStartup(row.startups) : null,
    investor: row.investors ? mapInvestor(row.investors) : null,
    createdAt: dateValue(row.created_at),
  };
}

function mapNotification(row: any) {
  return {
    id: row.id,
    userId: row.profile_id,
    title: row.title || "",
    content: row.message || "",
    type: normalizeStatus(row.type),
    read: Boolean(row.read_at),
    createdAt: dateValue(row.created_at),
  };
}

function mapDocument(row: any) {
  return {
    id: row.id,
    startupId: row.startup_id,
    name: row.name || row.file_url || "Document",
    fileUrl: row.file_url,
    fileType: row.file_type,
    verificationStatus: normalizeStatus(row.verification_status),
    comments: row.comments || "",
    createdAt: dateValue(row.created_at),
  };
}

function mapMilestone(row: any) {
  return {
    id: row.id,
    startupId: row.startup_id,
    title: row.title || "",
    description: row.description || "",
    dateAchieved: dateValue(row.achieved_at || row.created_at),
    status: normalizeStatus(row.status || "COMPLETED"),
    createdAt: dateValue(row.created_at),
  };
}

function mapRating(row: any) {
  return {
    id: row.id,
    raterId: row.reviewer_id,
    rateeId: row.target_id,
    score: toNumber(row.score, 0),
    review: row.review || "",
    createdAt: dateValue(row.created_at),
  };
}

function mapFeedback(row: any) {
  return {
    id: row.id,
    startupId: row.startup_id,
    investorId: row.investor_id,
    provider: normalizeStatus(row.category),
    marketPotential: null,
    teamStrength: null,
    productReadiness: null,
    businessModelScore: null,
    scalability: null,
    communication: null,
    transparency: null,
    professionalism: null,
    comment: row.comment || "",
    createdAt: dateValue(row.created_at),
  };
}

function mapReport(row: any) {
  return {
    id: row.id,
    reporterId: row.reporter_id,
    reportedUserId: row.target_id,
    reason: row.reason || "",
    details: row.details || "",
    status: normalizeStatus(row.status),
    createdAt: dateValue(row.created_at),
  };
}

function mapVerificationItem(targetType: string, targetId: string, targetName: string, details: string, createdAt: any) {
  return {
    id: `v-${targetType.toLowerCase()}-${targetId}`,
    targetId,
    targetType,
    targetName,
    status: "PENDING",
    details,
    createdAt: dateValue(createdAt),
  };
}

async function getProfile(userId: string) {
  const { data, error } = await supabaseAdmin.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (error || !data) return null;
  return data;
}

async function getStartupByProfileId(profileId: string) {
  const { data, error } = await supabaseAdmin.from("startups").select("*").eq("profile_id", profileId).maybeSingle();
  if (error || !data) return null;
  return data;
}

async function getInvestorByProfileId(profileId: string) {
  const { data, error } = await supabaseAdmin.from("investors").select("*").eq("profile_id", profileId).maybeSingle();
  if (error || !data) return null;
  return data;
}

async function getChatRoom(roomId: string) {
  const { data, error } = await supabaseAdmin.from("conversations").select("*, startups(*), investors(*)").eq("id", roomId).maybeSingle();
  if (error || !data) return null;
  return data;
}

async function requireStartup(context: any) {
  if (!context.user || context.user.role !== "STARTUP") throw new Error("Unauthorized");
  const startup = await getStartupByProfileId(context.user.userId);
  if (!startup) throw new Error("Startup profile not found");
  return startup;
}

async function requireInvestor(context: any) {
  if (!context.user || context.user.role !== "INVESTOR") throw new Error("Unauthorized");
  const investor = await getInvestorByProfileId(context.user.userId);
  if (!investor) throw new Error("Investor profile not found");
  return investor;
}

function isAdmin(context: any) {
  if (!context.user || context.user.role !== "ADMIN") return false;
  if (!ADMIN_EMAIL) return true;
  return context.user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
}

async function verifyDocumentResolver(_: any, { documentId, status, comments }: any, context: any) {
  if (!isAdmin(context)) throw new Error("Forbidden");
  const { data, error } = await supabaseAdmin.from("documents").update({
    verification_status: String(status).toLowerCase(),
    comments: comments || "",
  }).eq("id", documentId).select("*").maybeSingle();
  if (error || !data) throw new Error(error?.message || "Failed to verify document");
  return true;
}

function startupInputToRow(input: any, profileId: string, existing?: any) {
  const scamRes = ScamDetectionEngine.analyzeStartup({
    ...existing,
    startup_name: input.name || existing?.startup_name,
    logo: input.logo || existing?.logo,
    industry: input.industry || existing?.industry,
    locationCountry: input.locationCountry || existing?.locationCountry,
    locationState: input.locationState || existing?.locationState,
    locationCity: input.locationCity || existing?.locationCity,
    fundingStage: input.fundingStage || existing?.fundingStage,
    revenue: input.revenue ?? existing?.revenue,
    pitchDeckUrl: input.pitchDeckUrl || existing?.pitchDeckUrl,
    registrationNumber: input.registrationNumber || existing?.registration_number,
  });
  const docs = existing ? [{ name: existing.registration_number || existing.id }] : [];
  const readRes = ReadinessEngine.calculateReadiness({
    ...existing,
    name: input.name || existing?.startup_name,
    industry: input.industry || existing?.industry,
    locationCountry: input.locationCountry || existing?.locationCountry,
    locationState: input.locationState || existing?.locationState,
    locationCity: input.locationCity || existing?.locationCity,
    fundingStage: input.fundingStage || existing?.funding_stage,
    revenue: input.revenue ?? existing?.revenue ?? 0,
    teamSize: input.teamSize ?? existing?.team_size ?? 1,
    foundingYear: input.foundingYear ?? existing?.founding_year ?? new Date().getFullYear(),
    description: input.description || existing?.description || "",
    website: input.website || existing?.website || "",
    businessModel: input.businessModel || existing?.business_model || "B2B",
    pitchDeckUrl: input.pitchDeckUrl || existing?.pitch_deck_url,
    registrationNumber: input.registrationNumber || existing?.registration_number || profileId,
    verificationStatus: existing?.verified ? "VERIFIED" : "PENDING",
  }, docs, []);
  return {
    profile_id: profileId,
    startup_name: input.name || existing?.startup_name || "Untitled Startup",
    description: input.description || existing?.description || "",
    industry: input.industry || existing?.industry || "SaaS",
    funding_stage: input.fundingStage || existing?.funding_stage || "Seed",
    website: input.website || existing?.website || "",
    team_size: toNumber(input.teamSize ?? existing?.team_size ?? 1, 1),
    founding_year: toNumber(input.foundingYear ?? existing?.founding_year ?? new Date().getFullYear(), new Date().getFullYear()),
    revenue: toNumber(input.revenue ?? existing?.revenue ?? 0, 0),
    readiness_score: readRes.score,
    trust_score: scamRes.trustScore,
  };
}

function investorInputToRow(input: any, profileId: string, existing?: any) {
  const scamRes = ScamDetectionEngine.analyzeInvestor({
    ...existing,
    organization: input.organization || existing?.organization,
    bio: input.bio || existing?.bio,
    preferredIndustries: input.preferredIndustries || existing?.preferred_industries,
    preferredRegions: input.preferredRegions || existing?.preferred_locations,
    investmentRangeMin: input.investmentRangeMin ?? existing?.investment_min,
    investmentRangeMax: input.investmentRangeMax ?? existing?.investment_max,
  });
  return {
    profile_id: profileId,
    organization: input.organization || existing?.organization || "Untitled Investor",
    bio: input.bio || existing?.bio || "",
    preferred_industries: toArray(input.preferredIndustries || existing?.preferred_industries || []),
    preferred_locations: toArray(input.preferredRegions || existing?.preferred_locations || []),
    investment_min: toNumber(input.investmentRangeMin ?? existing?.investment_min ?? 0, 0),
    investment_max: toNumber(input.investmentRangeMax ?? existing?.investment_max ?? 0, 0),
  };
}

function normalizeStatus(status: any) {
  if (!status) return "PENDING";
  return String(status).toUpperCase();
}

function normalizeRole(role: any): "STARTUP" | "INVESTOR" | "ADMIN" {
  const r = String(role || "").toLowerCase();
  if (r === "startup") return "STARTUP";
  if (r === "investor") return "INVESTOR";
  if (r === "admin") return "ADMIN";
  return "INVESTOR";
}

function toArray(value: any): any[] {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    if (value.startsWith("[") && value.endsWith("]")) {
      try { return JSON.parse(value); } catch {}
    }
    return [value];
  }
  return [value];
}

function toNumber(value: any, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function dateValue(value: any) {
  if (!value) return new Date().toISOString();
  return new Date(value).toISOString();
}

function riskFromScore(score: number) {
  if (score < 60) return "HIGH";
  if (score < 85) return "MEDIUM";
  return "LOW";
}

