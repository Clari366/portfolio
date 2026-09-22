import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class VerificationService {
  private readonly logger = new Logger(VerificationService.name);

  /**
   * Calculates the distance between two coordinate points in meters using the Haversine formula.
   */
  calculateDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371e3; // Earth's radius in meters
    const radLat1 = (lat1 * Math.PI) / 180;
    const radLat2 = (lat2 * Math.PI) / 180;
    const deltaLat = ((lat2 - lat1) * Math.PI) / 180;
    const deltaLon = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
      Math.cos(radLat1) * Math.cos(radLat2) * Math.sin(deltaLon / 2) * Math.sin(deltaLon / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }

  /**
   * Verifies if a given punch location is within the allowed radius of a site.
   */
  verifyGeofence(punchLat: number, punchLon: number, siteLat: number, siteLon: number, radiusMeters: number): { isWithin: boolean; distance: number } {
    const distance = this.calculateDistanceMeters(punchLat, punchLon, siteLat, siteLon);
    this.logger.debug(`Geofence check: punch is ${distance.toFixed(2)}m away from site (radius: ${radiusMeters}m)`);
    return {
      isWithin: distance <= radiusMeters,
      distance
    };
  }

  /**
   * Mock implementation for Facial Liveness verification.
   * In a real implementation, this would call AWS Rekognition, Azure Face, or a similar provider.
   */
  async verifyFaceLiveness(imageBuffer: Buffer, referenceImageId: string): Promise<{ isVerified: boolean; confidenceScore: number }> {
    this.logger.log(`Verifying facial liveness against reference ${referenceImageId}`);
    
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 800));
    
    // Mock successful verification
    return {
      isVerified: true,
      confidenceScore: 0.95
    };
  }
}
