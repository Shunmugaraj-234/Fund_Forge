export const typeDefs = `#graphql
  scalar JSON

  type User {
    id: ID!
    email: String!
    role: String!
    startup: Startup
    investor: Investor
    createdAt: String!
  }

  type Startup {
    id: ID!
    userId: ID!
    name: String!
    logo: String
    industry: String!
    locationCountry: String!
    locationState: String!
    locationCity: String!
    fundingStage: String!
    description: String!
    website: String!
    teamSize: Int!
    foundingYear: Int!
    revenue: Float!
    businessModel: String!
    pitchDeckUrl: String
    registrationNumber: String!
    eligibilityScore: Int!
    readinessScore: Int!
    trustScore: Int!
    riskLevel: String!
    verificationStatus: String!
    fundingRequests: [FundingRequest!]!
    milestones: [Milestone!]!
    documents: [Document!]!
    ratings: [Rating!]
    createdAt: String!
  }

  type Investor {
    id: ID!
    userId: ID!
    name: String!
    organization: String!
    bio: String!
    preferredIndustries: [String!]!
    investmentRangeMin: Float!
    investmentRangeMax: Float!
    preferredRegions: [String!]!
    portfolioCompanies: [String!]!
    investmentHistory: String
    trustScore: Int!
    riskLevel: String!
    verificationStatus: String!
    ratings: [Rating!]
    createdAt: String!
  }

  type FundingRequest {
    id: ID!
    startupId: ID!
    startup: Startup!
    amount: Float!
    purpose: String!
    equityOffered: Float!
    pitchDeckUrl: String
    status: String!
    createdAt: String!
  }

  type MatchScore {
    id: ID!
    startupId: ID!
    startup: Startup!
    investorId: ID!
    investor: Investor!
    score: Int!
    factors: String!
  }

  type ChatRoom {
    id: ID!
    startupId: ID!
    startup: Startup!
    investorId: ID!
    investor: Investor!
    updatedAt: String!
    latestMessage: Message
    messages: [Message!]!
  }

  type Message {
    id: ID!
    chatRoomId: ID!
    senderId: ID!
    text: String!
    fileUrl: String
    fileType: String
    read: Boolean!
    createdAt: String!
  }

  type Rating {
    id: ID!
    raterId: ID!
    rateeId: ID!
    score: Int!
    review: String!
    createdAt: String!
  }

  type Feedback {
    id: ID!
    startupId: ID!
    startup: Startup!
    investorId: ID!
    investor: Investor!
    provider: String!
    marketPotential: Int
    teamStrength: Int
    productReadiness: Int
    businessModelScore: Int
    scalability: Int
    communication: Int
    transparency: Int
    professionalism: Int
    comment: String!
    createdAt: String!
  }

  type Milestone {
    id: ID!
    startupId: ID!
    title: String!
    description: String!
    dateAchieved: String!
    status: String!
  }

  type Notification {
    id: ID!
    userId: ID!
    title: String!
    content: String!
    type: String!
    read: Boolean!
    createdAt: String!
  }

  type Document {
    id: ID!
    startupId: ID!
    name: String!
    fileUrl: String!
    fileType: String!
    verificationStatus: String!
    comments: String
    createdAt: String!
  }

  type Meeting {
    id: ID!
    startupId: ID!
    startup: Startup!
    investorId: ID!
    investor: Investor!
    title: String!
    description: String
    scheduledAt: String!
    status: String!
    meetingLink: String
  }

  type Report {
    id: ID!
    reporterId: ID!
    reportedUserId: ID!
    reason: String!
    details: String!
    status: String!
    createdAt: String!
  }

  type AdminLog {
    id: ID!
    adminId: ID!
    action: String!
    targetType: String!
    targetId: ID!
    details: String!
    createdAt: String!
  }

  type AuthPayload {
    token: String
    refreshToken: String
    user: User
    requiresConfirmation: Boolean
  }

  type AdminAnalytics {
    totalStartups: Int!
    totalInvestors: Int!
    totalDeals: Int!
    totalFundingRequested: Float!
    verificationRequestsCount: Int!
    recentActivities: [String!]!
  }

  type VerificationQueueItem {
    id: ID!
    targetId: ID!
    targetType: String!
    targetName: String!
    status: String!
    details: String!
    createdAt: String!
  }

  input StartupInput {
    name: String!
    logo: String
    industry: String!
    locationCountry: String!
    locationState: String!
    locationCity: String!
    fundingStage: String!
    description: String!
    website: String!
    teamSize: Int!
    foundingYear: Int!
    revenue: Float!
    businessModel: String!
    pitchDeckUrl: String
    registrationNumber: String!
  }

  input InvestorInput {
    name: String!
    organization: String!
    bio: String!
    preferredIndustries: [String!]!
    investmentRangeMin: Float!
    investmentRangeMax: Float!
    preferredRegions: [String!]!
    portfolioCompanies: [String!]!
    investmentHistory: String
  }

  input FeedbackInput {
    startupId: ID!
    investorId: ID!
    provider: String!
    marketPotential: Int
    teamStrength: Int
    productReadiness: Int
    businessModelScore: Int
    scalability: Int
    communication: Int
    transparency: Int
    professionalism: Int
    comment: String!
  }

  type Query {
    me: User
    startup(id: ID!): Startup
    investor(id: ID!): Investor
    startups(industry: String, country: String, minReadiness: Int): [Startup!]!
    investors: [Investor!]!
    fundingRequests: [FundingRequest!]!
    chatRooms: [ChatRoom!]!
    chatMessages(chatRoomId: ID!): [Message!]!
    geoMatches(startupId: ID, investorId: ID): [MatchScore!]!
    smartRecommendations: [Startup!]!
    adminAnalytics: AdminAnalytics!
    adminVerifications: [VerificationQueueItem!]!
    adminReports: [Report!]!
    adminDocuments: [Document!]!
    notifications: [Notification!]!
    meetings: [Meeting!]!
  }

  type Mutation {
    login(email: String!, password: String!): AuthPayload!
    register(email: String!, password: String!, role: String!, name: String!, detail: String!): AuthPayload!
    refreshAuthToken(refreshToken: String!): AuthPayload!

    createStartupProfile(input: StartupInput!): Startup!
    updateStartupProfile(input: StartupInput!): Startup!

    createInvestorProfile(input: InvestorInput!): Investor!
    updateInvestorProfile(input: InvestorInput!): Investor!

    createFundingRequest(amount: Float!, purpose: String!, equityOffered: Float!, pitchDeckUrl: String): FundingRequest!
    saveFundingRequest(fundingRequestId: ID!): Boolean!

    addMilestone(title: String!, description: String!, dateAchieved: String!, status: String!): Milestone!
    deleteMilestone(id: ID!): Boolean!

    uploadDocument(name: String!, fileUrl: String!, fileType: String!): Document!

    createChatRoom(startupId: ID!, investorId: ID!): ChatRoom!
    sendMessage(chatRoomId: ID!, text: String!, fileUrl: String, fileType: String): Message!

    scheduleMeeting(startupId: ID!, investorId: ID!, title: String!, description: String, scheduledAt: String!, meetingLink: String): Meeting!
    updateMeetingStatus(id: ID!, status: String!): Meeting!

    verifyProfile(targetId: ID!, targetType: String!, status: String!, comments: String): Boolean!
    verifyDocument(documentId: ID!, status: String!, comments: String): Boolean!

    submitReport(reportedUserId: ID!, reason: String!, details: String!): Report!
    resolveReport(reportId: ID!): Boolean!

    submitFeedback(input: FeedbackInput!): Feedback!
    submitRating(rateeId: ID!, score: Int!, review: String!): Rating!

    markNotificationsRead: Boolean!
    requestPasswordReset(email: String!): Boolean!
    resetPassword(token: String!, password: String!): Boolean!
    verifyEmail(token: String!): Boolean!
  }

  type Subscription {
    newMessage(chatRoomId: ID!): Message!
    newNotification(userId: ID!): Notification!
  }
`;
