export interface ScamAnalysisResult {
  trustScore: number;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  flags: string[];
}

export class ScamDetectionEngine {
  /**
   * Evaluates a startup's scam risk profile.
   */
  static analyzeStartup(startup: any, activeRequests: any[] = []): ScamAnalysisResult {
    const flags: string[] = [];
    let penalties = 0;

    // 1. Check Profile Completeness
    if (!startup.description || startup.description.length < 50) {
      flags.push("Description is dangerously short or missing");
      penalties += 15;
    }
    if (!startup.logo) {
      flags.push("Missing company logo");
      penalties += 5;
    }

    // 2. Check Website Sanity
    if (!startup.website || startup.website.trim() === "") {
      flags.push("No official website link provided");
      penalties += 25;
    } else {
      const url = startup.website.toLowerCase();
      const isSuspiciousTLD = url.endsWith('.xyz') || url.endsWith('.info') || url.endsWith('.top') || url.endsWith('.click');
      if (isSuspiciousTLD) {
        flags.push("Uses suspicious low-cost TLD (.xyz, .info, .top)");
        penalties += 10;
      }
      // Check if domain contains common spam terms
      if (url.includes('free') || url.includes('deal') || url.includes('scam')) {
        flags.push("Domain contains suspicious keywords");
        penalties += 15;
      }
    }

    // 3. Registration Number Validate
    if (!startup.registrationNumber || startup.registrationNumber.length < 5) {
      flags.push("Invalid or missing official business registration certificate number");
      penalties += 20;
    }

    // 4. Financial Valuation Check (Revenue vs Funding Requests)
    if (activeRequests && activeRequests.length > 0) {
      for (const req of activeRequests) {
        // High requested amount with zero revenue
        if (startup.revenue === 0 && req.amount > 1000000) {
          flags.push(`Extremely high funding request ($${req.amount.toLocaleString()}) relative to zero annual revenue`);
          penalties += 20;
        }
        // Unrealistic Equity Offered
        if (req.equityOffered <= 0.5 && req.amount > 5000000) {
          flags.push("Extremely low equity offered (< 0.5%) for a high request size ($5M+)");
          penalties += 10;
        }
        if (req.equityOffered >= 90) {
          flags.push("Unrealistic equity percentage offered (> 90%)");
          penalties += 15;
        }
      }
    }

    // 5. Team Size check
    if (startup.teamSize <= 0) {
      flags.push("Reported team size is zero or negative");
      penalties += 10;
    }

    // Calculate final score
    const trustScore = Math.max(100 - penalties, 0);
    let riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' = 'LOW';
    if (trustScore < 50) {
      riskLevel = 'HIGH';
    } else if (trustScore < 80) {
      riskLevel = 'MEDIUM';
    }

    return {
      trustScore,
      riskLevel,
      flags
    };
  }

  /**
   * Evaluates an investor's scam risk profile.
   */
  static analyzeInvestor(investor: any): ScamAnalysisResult {
    const flags: string[] = [];
    let penalties = 0;

    // 1. Profile completeness
    if (!investor.bio || investor.bio.length < 30) {
      flags.push("Bio is missing or very generic");
      penalties += 15;
    }
    if (!investor.organization || investor.organization.trim() === "" || investor.organization.toLowerCase() === "none") {
      flags.push("No firm or organization name listed");
      penalties += 20;
    }

    // 2. Preferences completeness
    if (!investor.preferredIndustries || investor.preferredIndustries.length === 0) {
      flags.push("Investment industry preferences not set");
      penalties += 15;
    }
    if (!investor.preferredRegions || investor.preferredRegions.length === 0) {
      flags.push("Investment region preferences not set");
      penalties += 10;
    }

    // 3. Investment range anomaly
    if (investor.investmentRangeMin <= 0 || investor.investmentRangeMax <= 0) {
      flags.push("Invalid investment parameters (negative or zero)");
      penalties += 15;
    }
    if (investor.investmentRangeMin > investor.investmentRangeMax) {
      flags.push("Minimum investment range exceeds maximum range");
      penalties += 10;
    }

    // Calculate score
    const trustScore = Math.max(100 - penalties, 0);
    let riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' = 'LOW';
    if (trustScore < 60) {
      riskLevel = 'HIGH';
    } else if (trustScore < 85) {
      riskLevel = 'MEDIUM';
    }

    return {
      trustScore,
      riskLevel,
      flags
    };
  }
}
