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

export class GeoMatchEngine {
  /**
   * Calculates a match score between a startup and an investor.
   * Returns a score between 0 and 100, and a details object.
   */
  static calculateScore(startup: any, investor: any, activeFundingRequest?: any): { score: number; factors: GeoMatchFactors } {
    let locationScore = 0;
    let industryScore = 0;
    let fundingAmountScore = 0;
    let stageScore = 0;

    // 1. Geography Check (Max 30 pts)
    const isPreferredRegion = investor.preferredRegions?.some(
      (r: string) => 
        r.toLowerCase() === startup.locationCountry.toLowerCase() ||
        r.toLowerCase() === 'global' ||
        r.toLowerCase() === 'all'
    );

    if (isPreferredRegion) {
      locationScore += 20;
    } else if (startup.locationCountry.toLowerCase() === 'usa' && investor.preferredRegions?.some((r: string) => r.toLowerCase() === 'north america')) {
      locationScore += 15;
    }

    // Direct country match
    const countryMatch = startup.locationCountry.toLowerCase() === (investor.preferredRegions?.[0]?.toLowerCase() || '');
    if (countryMatch) locationScore += 5;

    // State & City match bump
    const cityMatch = startup.locationCity.toLowerCase() === (investor.locationCity?.toLowerCase() || '');
    if (cityMatch) locationScore += 10;
    else if (startup.locationState.toLowerCase() === (investor.locationState?.toLowerCase() || '')) {
      locationScore += 5;
    }

    // Cap location score at 30
    locationScore = Math.min(locationScore, 30);

    // 2. Industry Match (Max 30 pts)
    const hasIndustry = investor.preferredIndustries?.some(
      (ind: string) => ind.toLowerCase() === startup.industry.toLowerCase()
    );

    if (hasIndustry) {
      industryScore = 30;
    } else {
      // Partial match (e.g. Fintech is in Tech, Edtech is in Tech)
      const isTechStartup = ['fintech', 'edtech', 'saas', 'ai', 'biotech', 'crypto', 'software'].includes(startup.industry.toLowerCase());
      const prefersTech = investor.preferredIndustries?.some((ind: string) => 
        ['technology', 'software', 'internet', 'it', 'digital'].includes(ind.toLowerCase())
      );
      if (isTechStartup && prefersTech) {
        industryScore = 15;
      }
    }

    // 3. Investment Range vs Funding Request (Max 30 pts)
    const requestAmount = activeFundingRequest ? activeFundingRequest.amount : (startup.revenue > 0 ? startup.revenue * 2 : 100000); // fallback heuristic
    
    if (requestAmount >= investor.investmentRangeMin && requestAmount <= investor.investmentRangeMax) {
      fundingAmountScore = 30;
    } else if (requestAmount < investor.investmentRangeMin) {
      // Request is smaller than investor min (often acceptable for early stage, but lower priority)
      const ratio = requestAmount / investor.investmentRangeMin;
      fundingAmountScore = Math.round(ratio * 20); // up to 20 pts
    } else {
      // Request is higher than investor max (risky)
      const ratio = investor.investmentRangeMax / requestAmount;
      fundingAmountScore = Math.round(ratio * 15); // up to 15 pts
    }

    // 4. Funding Stage match (Max 10 pts)
    // Map stage strings to typical profiles
    const startupStage = startup.fundingStage.toLowerCase(); // pre-seed, seed, series a, etc.
    const investorHistory = (investor.investmentHistory || '').toLowerCase();
    
    const hasStageKeyword = investorHistory.includes(startupStage) || 
      (startupStage === 'pre-seed' && investorHistory.includes('angel')) ||
      (startupStage === 'seed' && investorHistory.includes('early')) ||
      (startupStage.startsWith('series') && investorHistory.includes('venture'));

    if (hasStageKeyword) {
      stageScore = 10;
    } else {
      stageScore = 5; // general baseline
    }

    const totalScore = locationScore + industryScore + fundingAmountScore + stageScore;

    return {
      score: Math.min(Math.max(totalScore, 0), 100),
      factors: {
        locationMatch: locationScore >= 15,
        locationScore,
        industryMatch: industryScore >= 15,
        industryScore,
        fundingAmountMatch: fundingAmountScore >= 20,
        fundingAmountScore,
        stageMatch: stageScore >= 8,
        stageScore
      }
    };
  }
}
