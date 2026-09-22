import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || 'super_secret_construction_key',
    });
  }

  async validate(payload: any) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        memberships: {
          include: {
            organization: true,
          }
        }
      }
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException();
    }

    const primaryMembership = (payload.organizationId
      ? user.memberships?.find((m) => m.organizationId === payload.organizationId)
      : null) || user.memberships?.[0];

    const role = user.email === 'platform.admin@construction.com'
      ? 'PLATFORM_ADMIN'
      : (primaryMembership?.role || 'EMPLOYEE');

    return {
      ...user,
      organizationId: primaryMembership?.organizationId || payload.organizationId || null,
      organizationName: primaryMembership?.organization?.name || (user.email === 'platform.admin@construction.com' ? 'Platform Management' : null),
      role,
    };
  }
}
