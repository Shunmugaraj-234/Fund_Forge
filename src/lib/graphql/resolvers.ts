import { GeoMatchEngine } from "@/lib/engines/geomatch";
import { ScamDetectionEngine } from "@/lib/engines/scam";
import { ReadinessEngine } from "@/lib/engines/readiness";
import { pubsub, EVENTS } from "@/lib/graphql/pubsub";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { supabase } from "@/lib/supabase";
import { verifyAccessTokenFromSupabase } from "@/lib/authSupabase";
import { randomUUID } from "crypto";

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || '';

function isSingleAdmin(email: string | undefined | null) {
  return ADMIN_EMAIL ? (email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase() : true;
}


// NOTE: This file was partially modified during Supabase migration.
// GraphQL is now wired to `resolversSupabase.ts`.
// Keep this file non-exporting to avoid TypeScript build failures.
export const resolvers: any = {

  Query: {
    me: async (_: any, __: any, context: any) => {
      if (!context.user) return null;
      try {
        const dbUser = await prisma.user.findUnique({
          where: { id: context.user.userId },
          include: { startup: true, investor: true },
        });
        if (dbUser) return dbUser;
      } catch {}
      return null;
    },

    startup: async (_: any, { id }: { id: string }) => {
      try {
        const startup = await prisma.startup.findUnique({
          where: { id },
          include: { fundingRequests: true, milestones: true, documents: true },
        });
        if (startup) return startup;
      } catch {}
      return null;
    },

    investor: async (_: any, { id }: { id: string }) => {
      try {
        const investor = await prisma.investor.findUnique({ where: { id } });
        if (investor) return investor;
      } catch {}
      return null;
    },

    startups: async (_: any, { industry, country, minReadiness }: any) => {
      try {
        const where: any = {};
        if (industry) where.industry = { contains: industry, mode: "insensitive" };
        if (country) where.locationCountry = { contains: country, mode: "insensitive" };
        if (minReadiness) where.readinessScore = { gte: minReadiness };
        const dbStartups = await prisma.startup.findMany({
          where,
          include: { fundingRequests: true, milestones: true, documents: true },
        });
        if (dbStartups.length > 0) return dbStartups;
      } catch {}
      return [];
    },

    investors: async () => {
      try {
        const dbInvestors = await prisma.investor.findMany();
        if (dbInvestors.length > 0) return dbInvestors;
      } catch {}
      return [];
    },

    fundingRequests: async () => {
      try {
        return await prisma.fundingRequest.findMany({ include: { startup: true } });
      } catch {}
      return [];
    },

    chatRooms: async (_: any, __: any, context: any) => {
      if (!context.user) throw new Error("Unauthorized");
      try {
        const isStartup = context.user.role === "STARTUP";
        const profile = isStartup
          ? await prisma.startup.findUnique({ where: { userId: context.user.userId } })
          : await prisma.investor.findUnique({ where: { userId: context.user.userId } });
        if (!profile) return [];
        const rooms = await prisma.chatRoom.findMany({
          where: isStartup ? { startupId: profile.id } : { investorId: profile.id },
          include: { startup: true, investor: true },
        });
        const roomsWithLatest = rooms.map((room) => {
          const msg = room.messages && room.messages.length > 0 ? room.messages[room.messages.length - 1] : null;
          return { ...room, latestMessage: msg };
        });
        return roomsWithLatest;
      } catch {}
      return [];
    },

    chatMessages: async (_: any, { chatRoomId }: { chatRoomId: string }) => {
      try {
        return await prisma.message.findMany({
          where: { chatRoomId },
          orderBy: { createdAt: "asc" },
        });
      } catch {}
      return [];
    },

    geoMatches: async (_: any, { startupId, investorId }: any, context: any) => {
      if (!context.user) throw new Error("Unauthorized");
      try {
        const where: any = {};
        if (startupId) where.startupId = startupId;
        if (investorId) where.investorId = investorId;
        const matches = await prisma.matchScore.findMany({
          where,
          include: { startup: true, investor: true },
        });
        if (matches.length > 0) return matches;
      } catch {}

      const query: any[] = [];
      if (startupId) query.push({ id: startupId });
      if (investorId) {
        const inv = await prisma.investor.findUnique({ where: { id: investorId } });
        if (inv) query.push({ id: investorId });
      }

      let startups: any[] = [];
      let investors: any[] = [];
      if (query[0] && startupId) {
        const s = await prisma.startup.findUnique({ where: { id: startupId } });
        if (s) startups.push(s);
      } else {
        startups = await prisma.startup.findMany();
      }
      if (query[1] && investorId) {
        const i = await prisma.investor.findUnique({ where: { id: investorId } });
        if (i) investors.push(i);
      } else {
        investors = await prisma.investor.findMany();
      }

      const computedMatches: any[] = [];
      for (const st of startups) {
        for (const inv of investors) {
          const reqs = await prisma.fundingRequest.findMany({ where: { startupId: st.id } });
          const req = reqs.length > 0 ? reqs[0] : null;
          const { score, factors } = GeoMatchEngine.calculateScore(st, inv, req);
          const match = await prisma.matchScore.findFirst({
            where: { startupId: st.id, investorId: inv.id },
          });
          const id = match ? match.id : `match-${st.id}-${inv.id}`;
          computedMatches.push({
            id,
            startupId: st.id,
            startup: st,
            investorId: inv.id,
            investor: inv,
            score,
            factors: JSON.stringify(factors),
          });
        }
      }
      return computedMatches.sort((a, b) => b.score - a.score);
    },

    smartRecommendations: async (_: any, __: any, context: any) => {
      if (!context.user) throw new Error("Unauthorized");
      if (context.user.role === "INVESTOR") {
        const investor = await prisma.investor.findUnique({ where: { userId: context.user.userId } });
        if (!investor) return [];
        const startups = await prisma.startup.findMany();
        const items = startups.map((st) => {
          const { score } = GeoMatchEngine.calculateScore(st, investor);
          return { st, score };
        });
        return items.sort((a, b) => b.score - a.score).map((x) => x.st);
      }
      return [];
    },

    adminAnalytics: async (_: any, __: any, context: any) => {
      if (!context.user || context.user.role !== "ADMIN") throw new Error("Forbidden");
      const [totalStartups, totalInvestors, totalDeals, totalFundingRequested, pendingDocs, pendingStartups, pendingDocsCount] = await Promise.all([
        prisma.startup.count(),
        prisma.investor.count(),
        prisma.meeting.count(),
        prisma.fundingRequest.aggregate({ _sum: { amount: true } }),
        prisma.document.count({ where: { verificationStatus: "PENDING" } }),
        prisma.startup.count({ where: { verificationStatus: "PENDING" } }),
        prisma.document.count({ where: { verificationStatus: "PENDING" } }),
      ]);

      return {
        totalStartups,
        totalInvestors,
        totalDeals,
        totalFundingRequested: totalFundingRequested._sum.amount || 0,
        verificationRequestsCount: pendingDocs + pendingStartups,
        recentActivities: [
          "BioMax Health requested Series A validation",
          "Marcus Vance completed transaction pipeline review",
          "EcoTrack IoT added milestone: MVP Core Dashboard Complete",
          "Document verification pending: Articles of Incorporation for Startup 1",
        ],
      };
    },

    adminVerifications: async (_: any, __: any, context: any) => {
      if (!context.user || context.user.role !== "ADMIN") throw new Error("Forbidden");
      const list: any[] = [];
      const pendingStartups = await prisma.startup.findMany({ where: { verificationStatus: "PENDING" } });
      for (const st of pendingStartups) {
        list.push({
          id: `v-st-${st.id}`,
          targetId: st.id,
          targetType: "STARTUP",
          targetName: st.name,
          status: "PENDING",
          details: `Startup registration check. Reg Number: ${st.registrationNumber}`,
          createdAt: st.createdAt.toISOString(),
        });
      }
      const pendingDocs = await prisma.document.findMany({ where: { verificationStatus: "PENDING" }, include: { startup: true } });
      for (const doc of pendingDocs) {
        list.push({
          id: `v-doc-${doc.id}`,
          targetId: doc.id,
          targetType: "DOCUMENT",
          targetName: doc.name,
          status: "PENDING",
          details: `Document verify. Startup: ${doc.startup?.name || "Unknown"}. File type: ${doc.fileType}`,
          createdAt: doc.createdAt.toISOString(),
        });
      }
      return list;
    },

    adminReports: async () => {
      return prisma.report.findMany();
    },

    adminDocuments: async () => {
      return prisma.document.findMany();
    },

    notifications: async (_: any, __: any, context: any) => {
      if (!context.user) return [];
      return prisma.notification.findMany({
        where: { userId: context.user.userId },
        orderBy: { createdAt: "desc" },
      });
    },

    meetings: async (_: any, __: any, context: any) => {
      if (!context.user) return [];
      const isStartup = context.user.role === "STARTUP";
      let profileId: string | null = null;
      if (isStartup) {
        const st = await prisma.startup.findUnique({ where: { userId: context.user.userId } });
        profileId = st?.id || null;
      } else {
        const inv = await prisma.investor.findUnique({ where: { userId: context.user.userId } });
        profileId = inv?.id || null;
      }
      if (!profileId) return [];
      const meetings = await prisma.meeting.findMany({
        where: isStartup ? { startupId: profileId } : { investorId: profileId },
        include: { startup: true, investor: true },
      });
      return meetings;
    },
  },

  Mutation: {
    login: async (_: any, { email, password }: any) => {
      const user = await prisma.user.findUnique({ where: { email }, include: { startup: true, investor: true } });
      if (!user) throw new Error('Invalid credentials');
      const passwordValid = await AuthService.comparePassword(password, user.passwordHash);
      if (!passwordValid) throw new Error('Invalid credentials');
      const token = AuthService.signAccessToken({ userId: user.id, email: user.email, role: user.role });
      const refreshToken = await AuthService.createRefreshTokenSession(user.id, user.email, user.role);
      return {
        token,
        refreshToken,
        user: { id: user.id, email: user.email, role: user.role, startup: user.startup, investor: user.investor, createdAt: user.createdAt.toISOString() },
      };
    },

    register: async (_: any, { email, password, role, name, detail }: any) => {
      const existingUser = await prisma.user.findUnique({ where: { email } });
      if (existingUser) throw new Error('Email already registered');
      if (role === 'STARTUP') {
        const dup = await DuplicateProfileChecker.checkStartup(prisma, { name, website: '', registrationNumber: detail, founderEmail: email });
        if (dup.isDuplicate) throw new Error(dup.reason);
      } else if (role === 'INVESTOR') {
        const dup = await DuplicateProfileChecker.checkInvestor(prisma, { email, organization: detail });
        if (dup.isDuplicate) throw new Error(dup.reason);
      }
      const passwordHash = await AuthService.hashPassword(password);
      const newUser = await prisma.user.create({ data: { email, passwordHash, role } });
      let profile: any = null;
      if (role === 'STARTUP') {
        profile = await prisma.startup.create({ data: { userId: newUser.id, name, industry: 'SaaS', locationCountry: 'USA', locationState: 'California', locationCity: 'San Francisco', fundingStage: 'Seed', description: 'No description provided yet.', website: 'https://temp-website.io', teamSize: 1, foundingYear: new Date().getFullYear(), revenue: 0, businessModel: 'B2B', registrationNumber: detail } });
      } else if (role === 'INVESTOR') {
        profile = await prisma.investor.create({ data: { userId: newUser.id, name, organization: detail, bio: 'Looking for interesting deals.', preferredIndustries: ['SaaS', 'AI'], investmentRangeMin: 10000, investmentRangeMax: 500000, preferredRegions: ['USA'], portfolioCompanies: [], investmentHistory: 'Angel Backer' } });
      }
      const token = AuthService.signAccessToken({ userId: newUser.id, email: newUser.email, role: newUser.role });
      const refreshToken = await AuthService.createRefreshTokenSession(newUser.id, newUser.email, newUser.role);
      return {
        token,
        refreshToken,
        user: { id: newUser.id, email: newUser.email, role: newUser.role, startup: role === 'STARTUP' ? profile : null, investor: role === 'INVESTOR' ? profile : null, createdAt: newUser.createdAt.toISOString() },
      };
    },

    refreshAuthToken: async (_: any, { refreshToken }: { refreshToken: string }) => {
      const rotated = await AuthService.rotateRefreshToken(refreshToken);
      if (!rotated) throw new Error('Invalid or expired refresh token');
      const payload = AuthService.verifyAccessToken(rotated.accessToken);
      if (!payload) throw new Error('Token verification failed');
      return { token: rotated.accessToken, refreshToken: rotated.refreshToken, user: { id: payload.userId, email: payload.email, role: payload.role } };
    },

    createStartupProfile: async (_: any, { input }: any, context: any) => {
      if (!context.user || context.user.role !== "STARTUP") {
        throw new Error("Unauthorized");
      }
      const existing = await prisma.startup.findUnique({ where: { userId: context.user.userId } });
      if (existing) {
        throw new Error("Startup profile already exists");
      }
      const dup = await DuplicateProfileChecker.checkStartup(prisma, {
        name: input.name,
        website: input.website,
        registrationNumber: input.registrationNumber,
        founderEmail: context.user.email,
      });
      if (dup.isDuplicate) {
        throw new Error(dup.reason);
      }
      const data: any = {
        ...input,
        userId: context.user.userId,
        eligibilityScore: 50,
        readinessScore: 60,
        trustScore: 85,
        riskLevel: "LOW",
        verificationStatus: "PENDING",
      };
      const scamRes = ScamDetectionEngine.analyzeStartup(data);
      data.trustScore = scamRes.trustScore;
      data.riskLevel = scamRes.riskLevel;
      const startup = await prisma.startup.create({ data });
      return startup;
    },

    updateStartupProfile: async (_: any, { input }: any, context: any) => {
      if (!context.user || context.user.role !== "STARTUP") {
        throw new Error("Unauthorized");
      }
      const existing = await prisma.startup.findUnique({ where: { userId: context.user.userId } });
      if (!existing) {
        throw new Error("Startup profile not found");
      }
      const updatedData: any = {
        ...input,
        id: existing.id,
        userId: context.user.userId,
      };
      const scamRes = ScamDetectionEngine.analyzeStartup(updatedData);
      updatedData.trustScore = scamRes.trustScore;
      updatedData.riskLevel = scamRes.riskLevel;
      const docs = await prisma.document.findMany({ where: { startupId: existing.id } });
      const milestones = await prisma.milestone.findMany({ where: { startupId: existing.id } });
      const readRes = ReadinessEngine.calculateReadiness(updatedData, docs, milestones);
      updatedData.readinessScore = readRes.score;
      const eligRes = ReadinessEngine.calculateEligibility(updatedData, readRes.score, docs);
      updatedData.eligibilityScore = eligRes.eligibilityScore;
      const startup = await prisma.startup.update({
        where: { id: existing.id },
        data: updatedData,
      });
      return startup;
    },

    createInvestorProfile: async (_: any, { input }: any, context: any) => {
      if (!context.user || context.user.role !== "INVESTOR") {
        throw new Error("Unauthorized");
      }
      const existing = await prisma.investor.findUnique({ where: { userId: context.user.userId } });
      if (existing) {
        throw new Error("Investor profile already exists");
      }
      const dup = await DuplicateProfileChecker.checkInvestor(prisma, {
        email: context.user.email,
        organization: input.organization,
      });
      if (dup.isDuplicate) {
        throw new Error(dup.reason);
      }
      const data: any = {
        ...input,
        userId: context.user.userId,
        trustScore: 90,
        riskLevel: "LOW",
        verificationStatus: "PENDING",
      };
      const scamRes = ScamDetectionEngine.analyzeInvestor(data);
      data.trustScore = scamRes.trustScore;
      data.riskLevel = scamRes.riskLevel;
      const investor = await prisma.investor.create({ data });
      return investor;
    },

    updateInvestorProfile: async (_: any, { input }: any, context: any) => {
      if (!context.user || context.user.role !== "INVESTOR") {
        throw new Error("Unauthorized");
      }
      const existing = await prisma.investor.findUnique({ where: { userId: context.user.userId } });
      if (!existing) {
        throw new Error("Investor profile not found");
      }
      const updatedData: any = { ...input, id: existing.id, userId: context.user.userId };
      const scamRes = ScamDetectionEngine.analyzeInvestor(updatedData);
      updatedData.trustScore = scamRes.trustScore;
      updatedData.riskLevel = scamRes.riskLevel;
      const investor = await prisma.investor.update({
        where: { id: existing.id },
        data: updatedData,
      });
      return investor;
    },

    createFundingRequest: async (_: any, { amount, purpose, equityOffered, pitchDeckUrl }: any, context: any) => {
      if (!context.user || context.user.role !== "STARTUP") {
        throw new Error("Unauthorized");
      }
      const startup = await prisma.startup.findUnique({ where: { userId: context.user.userId } });
      if (!startup) {
        throw new Error("Startup profile not found");
      }
      const newReq = await prisma.fundingRequest.create({
        data: {
          startupId: startup.id,
          amount,
          purpose,
          equityOffered,
          pitchDeckUrl: pitchDeckUrl || startup.pitchDeckUrl,
          status: "PENDING",
        },
      });
      const scamRes = ScamDetectionEngine.analyzeStartup(startup, [newReq]);
      await prisma.startup.update({
        where: { id: startup.id },
        data: { trustScore: scamRes.trustScore, riskLevel: scamRes.riskLevel },
      });
      return newReq;
    },

    saveFundingRequest: async (_: any, { fundingRequestId }: { fundingRequestId: string }, context: any) => {
      if (!context.user || context.user.role !== "INVESTOR") {
        throw new Error("Unauthorized");
      }
      const investor = await prisma.investor.findUnique({ where: { userId: context.user.userId } });
      if (!investor) {
        throw new Error("Investor profile not found");
      }
      const existing = await prisma.savedFundingRequest.findFirst({
        where: { investorId: investor.id, fundingRequestId },
      });
      if (existing) {
        await prisma.savedFundingRequest.delete({ where: { id: existing.id } });
        return false;
      }
      await prisma.savedFundingRequest.create({
        data: { investorId: investor.id, fundingRequestId },
      });
      return true;
    },

    addMilestone: async (_: any, { title, description, dateAchieved, status }: any, context: any) => {
      if (!context.user || context.user.role !== "STARTUP") {
        throw new Error("Unauthorized");
      }
      const startup = await prisma.startup.findUnique({ where: { userId: context.user.userId } });
      if (!startup) {
        throw new Error("Startup profile not found");
      }
      const ms = await prisma.milestone.create({
        data: {
          startupId: startup.id,
          title,
          description,
          dateAchieved: new Date(dateAchieved),
          status: status || "COMPLETED",
        },
      });
      const docs = await prisma.document.findMany({ where: { startupId: startup.id } });
      const milestones = await prisma.milestone.findMany({ where: { startupId: startup.id } });
      const readRes = ReadinessEngine.calculateReadiness(startup, docs, milestones);
      await prisma.startup.update({
        where: { id: startup.id },
        data: { readinessScore: readRes.score },
      });
      return ms;
    },

    deleteMilestone: async (_: any, { id }: { id: string }, context: any) => {
      if (!context.user) throw new Error("Unauthorized");
      const ms = await prisma.milestone.findUnique({ where: { id } });
      if (!ms) return false;
      await prisma.milestone.delete({ where: { id } });
      if (context.user.role === "STARTUP") {
        const startup = await prisma.startup.findUnique({ where: { userId: context.user.userId } });
        if (startup) {
          const docs = await prisma.document.findMany({ where: { startupId: startup.id } });
          const milestones = await prisma.milestone.findMany({ where: { startupId: startup.id } });
          const readRes = ReadinessEngine.calculateReadiness(startup, docs, milestones);
          await prisma.startup.update({ where: { id: startup.id }, data: { readinessScore: readRes.score } });
        }
      }
      return true;
    },

    uploadDocument: async (_: any, { name, fileUrl, fileType }: any, context: any) => {
      if (!context.user || context.user.role !== "STARTUP") {
        throw new Error("Unauthorized");
      }
      const startup = await prisma.startup.findUnique({ where: { userId: context.user.userId } });
      if (!startup) {
        throw new Error("Startup profile not found");
      }
      const verifyRes = DocumentVerificationEngine.analyzeDocument(name, fileUrl, fileType, startup);
      const doc = await prisma.document.create({
        data: {
          startupId: startup.id,
          name,
          fileUrl,
          fileType,
          verificationStatus: verifyRes.verified ? "VERIFIED" : "PENDING",
          comments: verifyRes.flags.length > 0 ? verifyRes.flags.join(", ") : "Structure validation passed.",
        },
      });
      if (!verifyRes.verified) {
        await prisma.notification.create({
          data: {
            userId: context.user.userId,
            title: "Document Marked Pending Manual Verification",
            content: `Document '${name}' contains flags: ${verifyRes.flags.join("; ")} and has been routed to admin queue.`,
            type: "VERIFICATION",
          },
        });
      }
      return doc;
    },

    createChatRoom: async (_: any, { startupId, investorId }: any, context: any) => {
      if (!context.user) throw new Error("Unauthorized");
      const existing = await prisma.chatRoom.findFirst({
        where: { startupId, investorId },
      });
      if (existing) return existing;
      const room = await prisma.chatRoom.create({ data: { startupId, investorId } });
      return room;
    },

    sendMessage: async (_: any, { chatRoomId, text, fileUrl, fileType }: any, context: any) => {
      if (!context.user) throw new Error("Unauthorized");
      const room = await prisma.chatRoom.findUnique({ where: { id: chatRoomId } });
      if (!room) throw new Error("Room not found");
      const msg = await prisma.message.create({
        data: {
          chatRoomId,
          senderId: context.user.userId,
          text,
          fileUrl,
          fileType,
          read: false,
        },
      });
      pubsub.publish(EVENTS.NEW_MESSAGE, { newMessage: msg });
      const targetUserId = context.user.role === "STARTUP" ? room.investorId : room.startupId;
      if (targetUserId) {
        const targetUser = await prisma.user.findUnique({ where: { id: targetUserId } });
        if (targetUser) {
          await prisma.notification.create({
            data: {
              userId: targetUser.id,
              title: "New Message Received",
              content: `${context.user.email} sent: "${text.substring(0, 30)}..."`,
              type: "MESSAGE",
            },
          });
          pubsub.publish(EVENTS.NEW_NOTIFICATION, { newNotification: { userId: targetUser.id } });
        }
      }
      return msg;
    },

    scheduleMeeting: async (_: any, { startupId, investorId, title, description, scheduledAt, meetingLink }: any, context: any) => {
      if (!context.user) throw new Error("Unauthorized");
      const meeting = await prisma.meeting.create({
        data: {
          startupId,
          investorId,
          title,
          description,
          scheduledAt: new Date(scheduledAt),
          status: "SCHEDULED",
          meetingLink: meetingLink || "https://meet.google.com/xyz-qpr-abc",
        },
      });
      const st = await prisma.startup.findUnique({ where: { id: startupId } });
      const inv = await prisma.investor.findUnique({ where: { id: investorId } });
      if (st?.userId) {
        await prisma.notification.create({
          data: {
            userId: st.userId,
            title: "Meeting Scheduled",
            content: `New meeting: '${title}' scheduled for ${new Date(scheduledAt).toLocaleString()}`,
            type: "MEETING",
          },
        });
      }
      if (inv?.userId) {
        await prisma.notification.create({
          data: {
            userId: inv.userId,
            title: "Meeting Confirmed",
            content: `Meeting: '${title}' added to calendar.`,
            type: "MEETING",
          },
        });
      }
      return meeting;
    },

    updateMeetingStatus: async (_: any, { id, status }: any) => {
      const meeting = await prisma.meeting.update({
        where: { id },
        data: { status },
      });
      return meeting;
    },

    verifyProfile: async (_: any, { targetId, targetType, status, comments }: any, context: any) => {
      if (!context.user || context.user.role !== "ADMIN") {
        throw new Error("Forbidden");
      }
      if (targetType === "STARTUP") {
        const startup = await prisma.startup.update({
          where: { id: targetId },
          data: { verificationStatus: status },
        });
        await prisma.notification.create({
          data: {
            userId: startup.userId,
            title: `Profile Verification: ${status}`,
            content: `Your profile has been ${status.toLowerCase()} by an administrator.`,
            type: "VERIFICATION",
          },
        });
      } else if (targetType === "INVESTOR") {
        const investor = await prisma.investor.update({
          where: { id: targetId },
          data: { verificationStatus: status },
        });
        await prisma.notification.create({
          data: {
            userId: investor.userId,
            title: `Profile Verification: ${status}`,
            content: `Your investor profile has been ${status.toLowerCase()} by an administrator.`,
            type: "VERIFICATION",
          },
        });
      }
      return true;
    },

    verifyDocument: async (_: any, { documentId, status, comments }: any, context: any) => {
      if (!context.user || context.user.role !== "ADMIN") {
        throw new Error("Forbidden");
      }
      const doc = await prisma.document.update({
        where: { id: documentId },
        data: { verificationStatus: status, comments },
        include: { startup: true },
      });
      if (doc.startup) {
        await prisma.notification.create({
          data: {
            userId: doc.startup.userId,
            title: `Document ${doc.name} verified: ${status}`,
            content: `Comments: ${comments || "none"}`,
            type: "VERIFICATION",
          },
        });
      }
      return true;
    },

    submitReport: async (_: any, { reportedUserId, reason, details }: any, context: any) => {
      if (!context.user) throw new Error("Unauthorized");
      const rep = await prisma.report.create({
        data: {
          reporterId: context.user.userId,
          reportedUserId,
          reason,
          details,
          status: "PENDING",
        },
      });
      return rep;
    },

    resolveReport: async (_: any, { reportId }: { reportId: string }, context: any) => {
      if (!context.user || context.user.role !== "ADMIN") {
        throw new Error("Forbidden");
      }
      await prisma.report.update({
        where: { id: reportId },
        data: { status: "RESOLVED" },
      });
      return true;
    },

    submitFeedback: async (_: any, { input }: any, context: any) => {
      if (!context.user) throw new Error("Unauthorized");
      const fb = await prisma.feedback.create({
        data: {
          ...input,
          provider: context.user.role,
        },
      });
      return fb;
    },

    submitRating: async (_: any, { rateeId, score, review }: any, context: any) => {
      if (!context.user) throw new Error("Unauthorized");
      const existing = await prisma.rating.findFirst({
        where: { raterId: context.user.userId, rateeId },
      });
      if (existing) {
        const rat = await prisma.rating.update({
          where: { id: existing.id },
          data: { score, review },
        });
        return rat;
      }
      const rat = await prisma.rating.create({
        data: {
          raterId: context.user.userId,
          rateeId,
          score,
          review,
        },
      });
      return rat;
    },

    markNotificationsRead: async (_: any, __: any, context: any) => {
      if (!context.user) return false;
      await prisma.notification.updateMany({
        where: { userId: context.user.userId, read: false },
        data: { read: true },
      });
      return true;
    },

    requestPasswordReset: async (_: any, { email }: { email: string }) => {
      try {
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) return true;
        const resetToken = AuthService.signAccessToken({ userId: user.id, email: user.email, role: user.role });
        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + 1);
        await prisma.passwordResetToken.create({
          data: { token: resetToken, userId: user.id, expiresAt },
        });
        await prisma.notification.create({
          data: {
            userId: user.id,
            title: "Password Reset Requested",
            content: `Use token ${resetToken} to reset your password.`,
            type: "SYSTEM",
          },
        });
        return true;
      } catch {
        return false;
      }
    },

    resetPassword: async (_: any, { token, password }: { token: string; password: string }) => {
      try {
        const payload = AuthService.verifyAccessToken(token);
        if (!payload) return false;
        const resetRecord = await prisma.passwordResetToken.findFirst({
          where: { token, userId: payload.userId, expiresAt: { gt: new Date() } },
        });
        if (!resetRecord) return false;
        const passwordHash = await AuthService.hashPassword(password);
        await prisma.user.update({
          where: { id: payload.userId },
          data: { passwordHash },
        });
        await prisma.passwordResetToken.delete({ where: { id: resetRecord.id } });
        return true;
      } catch {
        return false;
      }
    },

    verifyEmail: async (_: any, { token }: { token: string }) => {
      try {
        const payload = AuthService.verifyAccessToken(token);
        if (!payload) return false;
        await prisma.user.update({
          where: { id: payload.userId },
          data: { emailVerified: new Date() },
        });
        return true;
      } catch {
        return false;
      }
    },
  },

  Subscription: {
    newMessage: {
      subscribe: () => pubsub.asyncIterator(EVENTS.NEW_MESSAGE),
      resolve: (payload: any) => payload.newMessage,
    },
    newNotification: {
      subscribe: (_: any, { userId }: { userId: string }) => {
        const channel = `${EVENTS.NEW_NOTIFICATION}-${userId}`;
        return pubsub.asyncIterator(channel);
      },
      resolve: (payload: any) => payload.newNotification,
    },
  },
};

export default resolvers;
