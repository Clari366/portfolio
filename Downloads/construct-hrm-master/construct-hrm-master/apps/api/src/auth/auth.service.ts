import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async validateUser(email: string, pass: string): Promise<any> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user && await bcrypt.compare(pass, user.passwordHash)) {
      const { passwordHash: _passwordHash, ...result } = user;
      return result;
    }
    return null;
  }

  async login(user: any) {
    const dbUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      include: {
        memberships: {
          include: { organization: true },
        },
      },
    });

    const primaryMembership = dbUser?.memberships?.[0];
    const defaultOrgId = primaryMembership?.organizationId;
    const role = user.email === 'platform.admin@construction.com'
      ? 'PLATFORM_ADMIN'
      : (primaryMembership?.role || 'EMPLOYEE');

    const payload = { 
      email: user.email, 
      sub: user.id,
      organizationId: defaultOrgId,
      role,
    };

    return {
      access_token: this.jwtService.sign(payload),
      user: {
        ...dbUser,
        role,
        organizationId: defaultOrgId,
        organizationName: primaryMembership?.organization?.name || (user.email === 'platform.admin@construction.com' ? 'Platform Management' : null),
      },
    };
  }

  async register(data: any) {
    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await this.prisma.user.create({
      data: {
        email: data.email,
        passwordHash,
        firstName: data.firstName,
        lastName: data.lastName,
      },
    });
    return user;
  }
}
