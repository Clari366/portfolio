import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface HolidayFilterQuery {
  year?: string | number;
  state?: string;
  type?: string;
  isOptional?: string | boolean;
  exactState?: string | boolean;
}

@Injectable()
export class HolidaysService {
  constructor(private prisma: PrismaService) {}

  async findAll(organizationId: string, query: HolidayFilterQuery = {}) {
    const where: any = { organizationId };

    if (query.year) {
      const y = parseInt(query.year.toString(), 10);
      if (!isNaN(y)) {
        where.date = {
          gte: new Date(Date.UTC(y, 0, 1, 0, 0, 0, 0)),
          lte: new Date(Date.UTC(y, 11, 31, 23, 59, 59, 999)),
        };
      }
    }

    if (query.type) {
      where.type = query.type;
    }

    if (query.isOptional !== undefined) {
      where.isOptional = query.isOptional === 'true' || query.isOptional === true;
    }

    if (query.state) {
      const s = query.state.trim();
      if (s.toLowerCase() !== 'all') {
        const variants = Array.from(
          new Set([
            s,
            s.toLowerCase(),
            s.toUpperCase(),
            s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(),
          ]),
        );

        if (query.exactState === 'true' || query.exactState === true) {
          where.state = { in: variants };
        } else {
          where.OR = [
            { state: { in: variants } },
            { state: null },
          ];
        }
      }
    }

    return this.prisma.holiday.findMany({
      where,
      orderBy: { date: 'asc' },
    });
  }

  async findOne(organizationId: string, id: string) {
    const holiday = await this.prisma.holiday.findFirst({
      where: { id, organizationId },
    });

    if (!holiday) {
      throw new NotFoundException('Holiday not found');
    }

    return holiday;
  }

  async create(organizationId: string, data: any) {
    if (Array.isArray(data)) {
      if (data.length === 0) {
        return [];
      }
      const createdList = [];
      for (const item of data) {
        if (!item.name || !item.date) {
          throw new BadRequestException('Each holiday must include name and date');
        }
        const created = await this.prisma.holiday.create({
          data: {
            organizationId,
            name: item.name,
            date: new Date(item.date),
            type: item.type || 'NATIONAL',
            isOptional: Boolean(item.isOptional),
            state: item.state ?? null,
          },
        });
        createdList.push(created);
      }
      return createdList;
    }

    if (!data.name || !data.date) {
      throw new BadRequestException('Holiday must include name and date');
    }

    return this.prisma.holiday.create({
      data: {
        organizationId,
        name: data.name,
        date: new Date(data.date),
        type: data.type || 'NATIONAL',
        isOptional: Boolean(data.isOptional),
        state: data.state ?? null,
      },
    });
  }

  async update(organizationId: string, id: string, data: any) {
    await this.findOne(organizationId, id);

    const updatePayload: any = {};
    if (data.name !== undefined) updatePayload.name = data.name;
    if (data.date !== undefined) updatePayload.date = new Date(data.date);
    if (data.type !== undefined) updatePayload.type = data.type;
    if (data.isOptional !== undefined) updatePayload.isOptional = Boolean(data.isOptional);
    if (data.state !== undefined) updatePayload.state = data.state;

    return this.prisma.holiday.update({
      where: { id },
      data: updatePayload,
    });
  }

  async delete(organizationId: string, id: string) {
    await this.findOne(organizationId, id);

    return this.prisma.holiday.delete({
      where: { id },
    });
  }

  async seedIndianHolidays(organizationId: string, year: number) {
    const holidays = this.getIndianHolidaysForYear(year);
    const seeded = [];

    for (const h of holidays) {
      const record = await this.prisma.holiday.upsert({
        where: {
          organizationId_date_name: {
            organizationId,
            date: h.date,
            name: h.name,
          },
        },
        update: {
          type: h.type,
          isOptional: h.isOptional,
          state: h.state,
        },
        create: {
          organizationId,
          name: h.name,
          date: h.date,
          type: h.type,
          isOptional: h.isOptional,
          state: h.state,
        },
      });
      seeded.push(record);
    }

    return seeded;
  }

  private getIndianHolidaysForYear(year: number) {
    const holiDates: Record<number, { month: number; day: number }> = {
      2024: { month: 2, day: 25 },
      2025: { month: 2, day: 14 },
      2026: { month: 2, day: 4 },
      2027: { month: 2, day: 22 },
      2028: { month: 2, day: 11 },
    };

    const eidDates: Record<number, { month: number; day: number }> = {
      2024: { month: 3, day: 11 },
      2025: { month: 2, day: 31 },
      2026: { month: 2, day: 20 },
      2027: { month: 2, day: 10 },
      2028: { month: 1, day: 27 },
    };

    const diwaliDates: Record<number, { month: number; day: number }> = {
      2024: { month: 10, day: 1 },
      2025: { month: 9, day: 20 },
      2026: { month: 10, day: 8 },
      2027: { month: 9, day: 29 },
      2028: { month: 9, day: 17 },
    };

    const holi = holiDates[year] || { month: 2, day: 15 };
    const eid = eidDates[year] || { month: 2, day: 20 };
    const diwali = diwaliDates[year] || { month: 10, day: 8 };

    return [
      { name: 'Makar Sankranti', date: new Date(Date.UTC(year, 0, 14)), type: 'NATIONAL', isOptional: false, state: null },
      { name: 'Republic Day', date: new Date(Date.UTC(year, 0, 26)), type: 'NATIONAL', isOptional: false, state: null },
      { name: 'Holi', date: new Date(Date.UTC(year, holi.month, holi.day)), type: 'NATIONAL', isOptional: false, state: null },
      { name: 'Eid', date: new Date(Date.UTC(year, eid.month, eid.day)), type: 'NATIONAL', isOptional: false, state: null },
      { name: 'May Day', date: new Date(Date.UTC(year, 4, 1)), type: 'NATIONAL', isOptional: false, state: null },
      { name: 'Independence Day', date: new Date(Date.UTC(year, 7, 15)), type: 'NATIONAL', isOptional: false, state: null },
      { name: 'Gandhi Jayanti', date: new Date(Date.UTC(year, 9, 2)), type: 'NATIONAL', isOptional: false, state: null },
      { name: 'Diwali', date: new Date(Date.UTC(year, diwali.month, diwali.day)), type: 'NATIONAL', isOptional: false, state: null },
      { name: 'Christmas', date: new Date(Date.UTC(year, 11, 25)), type: 'NATIONAL', isOptional: false, state: null },
    ];
  }
}
