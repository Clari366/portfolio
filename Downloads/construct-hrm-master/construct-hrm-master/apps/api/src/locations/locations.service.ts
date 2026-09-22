import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class LocationsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(organizationId: string, data: any) {
    return this.prisma.location.create({
      data: {
        organizationId,
        name: data.name,
        code: data.code || `LOC-${Date.now().toString().slice(-4)}`,
        address: data.address || null,
        latitude: parseFloat(data.latitude),
        longitude: parseFloat(data.longitude),
        radiusMeters: data.radiusMeters ? parseFloat(data.radiusMeters) : 100,
        projectId: data.projectId || null,
        siteId: data.siteId || null,
        status: data.status || 'ACTIVE',
      },
      include: {
        project: true,
        site: true,
      },
    });
  }

  async findAll(organizationId: string, query: any = {}) {
    const { projectId, siteId, status } = query;
    return this.prisma.location.findMany({
      where: {
        organizationId,
        ...(projectId ? { projectId } : {}),
        ...(siteId ? { siteId } : {}),
        ...(status ? { status } : {}),
      },
      include: {
        project: true,
        site: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(organizationId: string, id: string) {
    const location = await this.prisma.location.findFirst({
      where: { id, organizationId },
      include: {
        project: true,
        site: true,
      },
    });

    if (!location) {
      throw new NotFoundException('Location not found');
    }
    return location;
  }

  async update(organizationId: string, id: string, data: any) {
    const existing = await this.findOne(organizationId, id);
    return this.prisma.location.update({
      where: { id: existing.id },
      data: {
        name: data.name !== undefined ? data.name : existing.name,
        code: data.code !== undefined ? data.code : existing.code,
        address: data.address !== undefined ? data.address : existing.address,
        latitude: data.latitude !== undefined ? parseFloat(data.latitude) : existing.latitude,
        longitude: data.longitude !== undefined ? parseFloat(data.longitude) : existing.longitude,
        radiusMeters: data.radiusMeters !== undefined ? parseFloat(data.radiusMeters) : existing.radiusMeters,
        projectId: data.projectId !== undefined ? data.projectId : existing.projectId,
        siteId: data.siteId !== undefined ? data.siteId : existing.siteId,
        status: data.status !== undefined ? data.status : existing.status,
      },
      include: {
        project: true,
        site: true,
      },
    });
  }

  async remove(organizationId: string, id: string) {
    const location = await this.findOne(organizationId, id);
    return this.prisma.location.delete({
      where: { id: location.id },
    });
  }

  /**
   * Calculates Haversine distance (in meters) between user GPS and geofence center
   */
  calculateDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ): number {
    const R = 6371e3; // Earth radius in meters
    const phi1 = (lat1 * Math.PI) / 180;
    const phi2 = (lat2 * Math.PI) / 180;
    const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
    const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
      Math.cos(phi1) *
        Math.cos(phi2) *
        Math.sin(deltaLambda / 2) *
        Math.sin(deltaLambda / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c);
  }

  async verifyGeofence(
    organizationId: string,
    locationId: string,
    latitude: number,
    longitude: number,
  ) {
    const location = await this.findOne(organizationId, locationId);
    const distanceMeters = this.calculateDistance(
      location.latitude,
      location.longitude,
      latitude,
      longitude,
    );
    const isWithinGeofence = distanceMeters <= location.radiusMeters;

    return {
      locationId: location.id,
      locationName: location.name,
      distanceMeters,
      radiusMeters: location.radiusMeters,
      isWithinGeofence,
    };
  }
}
