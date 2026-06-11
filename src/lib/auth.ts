import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import prisma from './prisma';

const JWT_SECRET = process.env.JWT_SECRET || 'fundforge-super-secret-key-12345';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'fundforge-refresh-secret-key-67890';

const ACCESS_TOKEN_EXPIRY = '15m'; // 15 minutes
const REFRESH_TOKEN_EXPIRY = '7d'; // 7 days

export interface JWTPayload {
  userId: string;
  email: string;
  role: 'STARTUP' | 'INVESTOR' | 'ADMIN';
}

// In-memory fallback for refresh tokens in sandbox mode
const memoryRefreshTokens = new Map<string, { userId: string; expiresAt: Date; revoked: boolean }>();

export class AuthService {
  /**
   * Hashes a plain text password.
   */
  static async hashPassword(password: string): Promise<string> {
    const salt = await bcrypt.genSalt(10);
    return bcrypt.hash(password, salt);
  }

  /**
   * Compares plain password with database hash.
   */
  static async comparePassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  /**
   * Generates a signed Access JWT token for the user.
   */
  static signAccessToken(payload: JWTPayload): string {
    return jwt.sign(
      { userId: payload.userId, email: payload.email, role: payload.role },
      JWT_SECRET,
      { expiresIn: ACCESS_TOKEN_EXPIRY }
    );
  }

  /**
   * Generates a signed Refresh JWT token for the user.
   */
  static signRefreshToken(payload: JWTPayload): string {
    return jwt.sign(
      { userId: payload.userId, email: payload.email, role: payload.role },
      JWT_REFRESH_SECRET,
      { expiresIn: REFRESH_TOKEN_EXPIRY }
    );
  }

  /**
   * Verifies an Access JWT token and returns payload.
   */
  static verifyAccessToken(token: string): JWTPayload | null {
    try {
      return jwt.verify(token, JWT_SECRET) as JWTPayload;
    } catch {
      return null;
    }
  }

  /**
   * Verifies a Refresh JWT token.
   */
  static verifyRefreshToken(token: string): JWTPayload | null {
    try {
      return jwt.verify(token, JWT_REFRESH_SECRET) as JWTPayload;
    } catch {
      return null;
    }
  }

  /**
   * Creates a Refresh Token record in PostgreSQL/Memory and returns the token.
   */
  static async createRefreshTokenSession(userId: string, email: string, role: JWTPayload['role']): Promise<string> {
    const token = this.signRefreshToken({ userId, email, role });
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days from now

    try {
      await prisma.refreshToken.create({
        data: {
          token,
          userId,
          expiresAt,
        }
      });
    } catch (err) {
      // Fallback to memoryDb in case DB is not yet running
      memoryRefreshTokens.set(token, { userId, expiresAt, revoked: false });
    }

    return token;
  }

  /**
   * Rotates an old refresh token, invalidating it and creating a new access/refresh pair.
   */
  static async rotateRefreshToken(oldToken: string): Promise<{ accessToken: string; refreshToken: string } | null> {
    const payload = this.verifyRefreshToken(oldToken);
    if (!payload) return null;

    try {
      // 1. Verify in database
      const dbToken = await prisma.refreshToken.findUnique({
        where: { token: oldToken }
      });

      if (!dbToken || dbToken.revoked || dbToken.expiresAt < new Date()) {
        if (dbToken) {
          // Automatic theft detection: if an old/expired token is presented, revoke all sessions for this user
          await prisma.refreshToken.updateMany({
            where: { userId: payload.userId },
            data: { revoked: true }
          });
        }
        return null;
      }

      // Revoke the old token
      await prisma.refreshToken.update({
        where: { id: dbToken.id },
        data: { revoked: true }
      });
    } catch {
      // Memory Fallback check
      const memToken = memoryRefreshTokens.get(oldToken);
      if (!memToken || memToken.revoked || memToken.expiresAt < new Date()) {
        return null;
      }
      memToken.revoked = true;
    }

    // Generate new tokens
    const accessToken = this.signAccessToken(payload);
    const refreshToken = await this.createRefreshTokenSession(payload.userId, payload.email, payload.role);

    return { accessToken, refreshToken };
  }

  /**
   * Revokes a refresh token session (logout).
   */
  static async revokeRefreshToken(token: string): Promise<boolean> {
    try {
      await prisma.refreshToken.update({
        where: { token },
        data: { revoked: true }
      });
      return true;
    } catch {
      const memToken = memoryRefreshTokens.get(token);
      if (memToken) {
        memToken.revoked = true;
        return true;
      }
      return false;
    }
  }

  /**
   * Extract user context from Next.js incoming request.
   */
  static async getUserFromRequest(req: Request): Promise<JWTPayload | null> {
    try {
      const authHeader = req.headers.get('authorization') || '';
      let token = '';

      if (authHeader.startsWith('Bearer ')) {
        token = authHeader.substring(7);
      } else {
        // Fallback check: cookies
        const cookieHeader = req.headers.get('cookie') || '';
        const tokenCookie = cookieHeader
          .split(';')
          .find(c => c.trim().startsWith('token='));
        if (tokenCookie) {
          token = tokenCookie.split('=')[1];
        }
      }

      if (!token) return null;

      return this.verifyAccessToken(token);
    } catch (err) {
      console.error('Auth context extractor error:', err);
      return null;
    }
  }
}
