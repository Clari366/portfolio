import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

export const ALLOW_ANY_ROLE_KEY = 'allow_any_role';
export const AllowAnyRole = () => SetMetadata(ALLOW_ANY_ROLE_KEY, true);
