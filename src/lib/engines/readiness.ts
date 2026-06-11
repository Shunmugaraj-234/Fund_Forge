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
  recommendedFunding: 'Angel Funding' | 'Seed Funding' | 'Series A Readiness' | 'Pre-Seed Baseline';
  suggestions: string[];
}

export class ReadinessEngine {
  /**
   * Calculates the overall Startup Readiness Score (0-100) and its breakdown.
   */
  static calculateReadiness(
    startup: any,
    documents: any[] = [],
    milestones: any[] = []
  ): { score: number; breakdown: ReadinessBreakdown } {
    
    // 1. Team Quality (Based on team size and experience heuristic)
    let teamQuality = 20; // baseline
    if (startup.teamSize > 15) teamQuality = 100;
    else if (startup.teamSize > 8) teamQuality = 85;
    else if (startup.teamSize > 4) teamQuality = 70;
    else if (startup.teamSize > 1) teamQuality = 50;

    // 2. Market Potential (Heuristic mapping based on industry and descriptions)
    let marketPotential = 60; // default baseline
    const premiumIndustries = ['ai', 'artificial intelligence', 'biotech', 'fintech', 'saas', 'clean energy'];
    if (premiumIndustries.includes(startup.industry?.toLowerCase())) {
      marketPotential = 90;
    } else if (['software', 'healthcare', 'edtech', 'cybersecurity'].includes(startup.industry?.toLowerCase())) {
      marketPotential = 80;
    }

    // 3. Product Maturity (Based on milestones completed)
    let productMaturity = 10;
    const completedMilestones = milestones.filter(m => m.status === 'COMPLETED' || m.status === 'completed');
    const milestoneTitles = completedMilestones.map(m => m.title.toLowerCase());

    const hasMVP = milestoneTitles.some(t => t.includes('mvp') || t.includes('prototype') || t.includes('completed'));
    const hasBeta = milestoneTitles.some(t => t.includes('beta') || t.includes('launch') || t.includes('customer'));
    const hasScale = milestoneTitles.some(t => t.includes('scale') || t.includes('expansion') || t.includes('revenue'));

    if (hasScale) productMaturity = 100;
    else if (hasBeta) productMaturity = 80;
    else if (hasMVP) productMaturity = 50;
    else if (completedMilestones.length > 0) productMaturity = 30;

    // 4. Revenue Growth (Heuristic based on ARR/revenue level)
    let revenueGrowth = 0;
    if (startup.revenue > 1000000) revenueGrowth = 100;
    else if (startup.revenue > 500000) revenueGrowth = 85;
    else if (startup.revenue > 200000) revenueGrowth = 70;
    else if (startup.revenue > 50000) revenueGrowth = 50;
    else if (startup.revenue > 0) revenueGrowth = 30;

    // 5. Profile Completeness
    let filledFields = 0;
    const fieldsToCheck = [
      'name', 'logo', 'industry', 'locationCountry', 'locationState', 
      'locationCity', 'fundingStage', 'description', 'website', 
      'teamSize', 'foundingYear', 'businessModel', 'pitchDeckUrl', 'registrationNumber'
    ];
    fieldsToCheck.forEach(field => {
      if (startup[field] !== undefined && startup[field] !== null && startup[field] !== '') {
        filledFields++;
      }
    });
    const profileCompleteness = Math.round((filledFields / fieldsToCheck.length) * 100);

    // 6. Verification Status Score
    let verificationStatusScore = 0;
    if (startup.verificationStatus === 'VERIFIED') {
      verificationStatusScore = 100;
    } else if (startup.verificationStatus === 'PENDING') {
      verificationStatusScore = 50;
    } else {
      verificationStatusScore = 0;
    }

    // Weight allocations:
    // Team Quality: 15%
    // Market Potential: 15%
    // Product Maturity: 20%
    // Revenue Growth: 20%
    // Profile Completeness: 15%
    // Verification Status: 15%
    const score = Math.round(
      (teamQuality * 0.15) +
      (marketPotential * 0.15) +
      (productMaturity * 0.20) +
      (revenueGrowth * 0.20) +
      (profileCompleteness * 0.15) +
      (verificationStatusScore * 0.15)
    );

    return {
      score,
      breakdown: {
        teamQuality,
        marketPotential,
        productMaturity,
        revenueGrowth,
        profileCompleteness,
        verificationStatusScore
      }
    };
  }

  /**
   * Calculates a startup's funding eligibility score and recommends suitable channels.
   */
  static calculateEligibility(
    startup: any,
    readinessScore: number,
    documents: any[] = []
  ): EligibilityResult {
    const suggestions: string[] = [];
    let score = readinessScore;

    // Adjust score based on document uploads
    const hasRegCert = documents.some(d => d.name.toLowerCase().includes('registration') || d.name.toLowerCase().includes('license'));
    const hasPitchDeck = documents.some(d => d.name.toLowerCase().includes('pitch') || d.name.toLowerCase().includes('deck'));
    
    if (hasRegCert) {
      score += 5;
    } else {
      suggestions.push("Upload your Business Registration Certificate to increase trust score");
      score -= 10;
    }

    if (hasPitchDeck || startup.pitchDeckUrl) {
      score += 5;
    } else {
      suggestions.push("Upload a detailed Pitch Deck for investors to analyze");
      score -= 10;
    }

    // Additional suggestions based on status
    if (startup.teamSize < 3) {
      suggestions.push("Build a core team with at least 3 co-founders or key hires");
    }
    if (startup.revenue <= 0) {
      suggestions.push("Focus on achieving product-market fit to generate early pilot revenue");
    }
    if (startup.verificationStatus !== 'VERIFIED') {
      suggestions.push("Request verification status from an administrator to unlock direct contact limits");
    }

    // Cap the score
    score = Math.min(Math.max(score, 0), 100);

    // Recommend funding channel
    let recommendedFunding: 'Angel Funding' | 'Seed Funding' | 'Series A Readiness' | 'Pre-Seed Baseline' = 'Pre-Seed Baseline';
    if (score >= 85) {
      recommendedFunding = 'Series A Readiness';
    } else if (score >= 65) {
      recommendedFunding = 'Seed Funding';
    } else if (score >= 45) {
      recommendedFunding = 'Angel Funding';
    }

    return {
      eligibilityScore: score,
      recommendedFunding,
      suggestions
    };
  }
}
