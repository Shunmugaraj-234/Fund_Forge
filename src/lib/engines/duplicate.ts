import { PrismaClient } from '@prisma/client';

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  reason?: string;
  matchedFields: string[];
}

export class DuplicateProfileChecker {
  /**
   * Checks for duplicate startup profiles in the database.
   */
  static async checkStartup(
    prisma: PrismaClient,
    params: {
      name: string;
      website: string;
      registrationNumber: string;
      founderEmail: string;
      excludeStartupId?: string;
    }
  ): Promise<DuplicateCheckResult> {
    const matchedFields: string[] = [];
    const reasons: string[] = [];

    // Normalize domain
    const cleanDomain = this.extractDomain(params.website);

    // 1. Check registration number (must be globally unique)
    if (params.registrationNumber) {
      const regMatch = await prisma.startup.findFirst({
        where: {
          registrationNumber: params.registrationNumber,
          id: params.excludeStartupId ? { not: params.excludeStartupId } : undefined,
        },
      });
      if (regMatch) {
        matchedFields.push('registrationNumber');
        reasons.push(`Registration number '${params.registrationNumber}' is already registered by startup '${regMatch.name}'`);
      }
    }

    // 2. Check website domain
    if (cleanDomain) {
      const webMatch = await prisma.startup.findFirst({
        where: {
          website: {
            contains: cleanDomain,
          },
          id: params.excludeStartupId ? { not: params.excludeStartupId } : undefined,
        },
      });
      if (webMatch) {
        matchedFields.push('website');
        reasons.push(`Domain '${cleanDomain}' is already associated with startup '${webMatch.name}'`);
      }
    }

    // 3. Check exact name match
    const nameMatch = await prisma.startup.findFirst({
      where: {
        name: {
          equals: params.name,
          mode: 'insensitive',
        },
        id: params.excludeStartupId ? { not: params.excludeStartupId } : undefined,
      },
    });
    if (nameMatch) {
      matchedFields.push('name');
      reasons.push(`A startup with the name '${params.name}' already exists`);
    }

    return {
      isDuplicate: matchedFields.length > 0,
      matchedFields,
      reason: reasons.join('. '),
    };
  }

  /**
   * Checks for duplicate investor profiles in the database.
   */
  static async checkInvestor(
    prisma: PrismaClient,
    params: {
      email: string;
      organization: string;
      excludeInvestorId?: string;
    }
  ): Promise<DuplicateCheckResult> {
    const matchedFields: string[] = [];
    const reasons: string[] = [];

    // 1. Check organization and email matches
    const orgMatch = await prisma.investor.findFirst({
      where: {
        organization: {
          equals: params.organization,
          mode: 'insensitive',
        },
        id: params.excludeInvestorId ? { not: params.excludeInvestorId } : undefined,
      },
      include: {
        user: true,
      }
    });

    if (orgMatch) {
      // If same organization and same contact email domain (or just exact name)
      // Check if it looks duplicate
      if (orgMatch.organization.toLowerCase() !== 'independent' && orgMatch.organization.toLowerCase() !== 'individual') {
        matchedFields.push('organization');
        reasons.push(`The organization '${params.organization}' is already registered by investor '${orgMatch.name}'`);
      }
    }

    // Email unique check is handled natively by User model unique constraints, but we can verify it
    const emailMatch = await prisma.user.findUnique({
      where: { email: params.email },
    });
    if (emailMatch && emailMatch.id !== (orgMatch?.userId || '')) {
      matchedFields.push('email');
      reasons.push(`The email address '${params.email}' is already registered on the platform`);
    }

    return {
      isDuplicate: matchedFields.length > 0,
      matchedFields,
      reason: reasons.join('. '),
    };
  }

  private static extractDomain(url: string): string | null {
    if (!url) return null;
    try {
      let temp = url.trim().toLowerCase();
      if (!temp.startsWith('http://') && !temp.startsWith('https://')) {
        temp = 'http://' + temp;
      }
      const parsed = new URL(temp);
      return parsed.hostname.replace('www.', '');
    } catch {
      return null;
    }
  }
}
