import { Controller, Get, Post, Body, Patch, Param, Query, UseGuards, Req } from '@nestjs/common';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator.js';
import { TenantGuard } from '../common/guards/tenant.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles, AllowAnyRole } from '../common/decorators/roles.decorator.js';
import { NotificationsService } from './notifications.service.js';
import { AuthGuard } from '@nestjs/passport';

@Controller('notifications')
@UseGuards(AuthGuard('jwt'), TenantGuard, RolesGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @AllowAnyRole()
  getNotifications(@CurrentTenant() orgId: string, @Query('limit') limit?: string) {
    return this.notificationsService.getNotifications(orgId, limit ? parseInt(limit) : 50);
  }

  @Get('unread-count')
  @AllowAnyRole()
  getUnreadCount(@CurrentTenant() orgId: string, @Req() req: any) {
    const userId = req.user?.id || req.user?.sub;
    return this.notificationsService.getUnreadCount(orgId, userId);
  }

  @Patch(':id/read')
  @AllowAnyRole()
  markRead(@CurrentTenant() orgId: string, @Param('id') id: string) {
    return this.notificationsService.markAsRead(orgId, id);
  }

  @Patch('read-all')
  @AllowAnyRole()
  markAllRead(@CurrentTenant() orgId: string, @Req() req: any) {
    const userId = req.user?.id || req.user?.sub;
    return this.notificationsService.markAllAsRead(orgId, userId);
  }

  @Post('test')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER')
  sendTest(@CurrentTenant() orgId: string, @Body() body: any) {
    return this.notificationsService.sendNotification({
      organizationId: orgId,
      title: body.title || 'Test Notification',
      body: body.body || 'This is a test notification payload',
      type: body.type || 'INFO',
      fallbackSms: body.fallbackSms
    });
  }

  @Post('dispatch-event')
  @Roles('OWNER', 'HR_ADMIN')
  dispatchEvent(@CurrentTenant() orgId: string, @Body() body: any) {
    return this.notificationsService.dispatchEvent(orgId, body.event, body.context);
  }

  @Post('check-expiring')
  @Roles('OWNER', 'HR_ADMIN', 'SAFETY_OFFICER')
  checkExpiring(@CurrentTenant() orgId: string, @Query('days') days?: string) {
    return this.notificationsService.checkExpiringItems(orgId, days ? parseInt(days) : 30);
  }
}
