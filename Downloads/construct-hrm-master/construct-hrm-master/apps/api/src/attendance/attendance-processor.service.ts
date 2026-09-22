import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class AttendanceProcessorService {
  private readonly logger = new Logger(AttendanceProcessorService.name);

  constructor(private prisma: PrismaService) {}

  private parseTime(date: Date, timeStr: string): Date {
    const [hours, minutes] = timeStr.split(':').map(Number);
    const result = new Date(date);
    result.setHours(hours, minutes, 0, 0);
    return result;
  }

  async processDay(organizationId: string, dateStr: string) {
    const targetDate = new Date(dateStr);
    targetDate.setHours(0, 0, 0, 0);
    
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    const rosters = await this.prisma.roster.findMany({
      where: {
        organizationId,
        date: {
          gte: targetDate,
          lte: endOfDay
        }
      },
      include: {
        shiftTemplate: true
      }
    });

    const punches = await this.prisma.timePunch.findMany({
      where: {
        organizationId,
        punchTime: {
          gte: targetDate,
          lte: endOfDay
        }
      },
      orderBy: {
        punchTime: 'asc'
      }
    });

    const punchesByEmployee = new Map<string, any[]>();
    for (const punch of punches) {
      if (!punchesByEmployee.has(punch.employeeId)) {
        punchesByEmployee.set(punch.employeeId, []);
      }
      punchesByEmployee.get(punch.employeeId)!.push(punch);
    }

    for (const roster of rosters) {
      const employeeId = roster.employeeId;
      const empPunches = punchesByEmployee.get(employeeId) || [];

      let firstPunchIn: Date | null = null;
      let lastPunchOut: Date | null = null;
      
      const inPunches = empPunches.filter(p => p.punchType === 'IN');
      const outPunches = empPunches.filter(p => p.punchType === 'OUT');

      if (inPunches.length > 0) {
        firstPunchIn = inPunches[0].punchTime;
      }
      if (outPunches.length > 0) {
        lastPunchOut = outPunches[outPunches.length - 1].punchTime;
      }

      let totalMinutes = 0;
      if (firstPunchIn && lastPunchOut && lastPunchOut > firstPunchIn) {
        totalMinutes = Math.floor((lastPunchOut.getTime() - firstPunchIn.getTime()) / 60000);
      }

      let breakMinutes = 0;
      let breakStart: Date | null = null;
      for (const p of empPunches) {
        if (p.punchType === 'BREAK_START' || p.punchType === 'LUNCH_START') {
          breakStart = p.punchTime;
        } else if ((p.punchType === 'BREAK_END' || p.punchType === 'LUNCH_END') && breakStart) {
          if (p.punchTime > breakStart) {
            breakMinutes += Math.floor((p.punchTime.getTime() - breakStart.getTime()) / 60000);
          }
          breakStart = null;
        }
      }

      const netMinutes = Math.max(0, totalMinutes - breakMinutes);
      
      const shiftStart = this.parseTime(targetDate, roster.shiftTemplate.startTime);
      const shiftEnd = this.parseTime(targetDate, roster.shiftTemplate.endTime);
      
      let shiftDurationMinutes = Math.floor((shiftEnd.getTime() - shiftStart.getTime()) / 60000);
      if (shiftDurationMinutes < 0) {
        shiftDurationMinutes += 24 * 60;
      }

      // Check if employee has an approved leave for this date
      const approvedLeave = await this.prisma.leaveRequest.findFirst({
        where: {
          organizationId,
          employeeId,
          status: { in: ['APPROVED', 'HR_APPROVED'] },
          startDate: { lte: endOfDay },
          endDate: { gte: targetDate },
        },
        include: { leaveType: true },
      });

      let status = 'ABSENT';
      let calculatedTotalMinutes = totalMinutes;

      if (approvedLeave && (!firstPunchIn || !lastPunchOut)) {
        status = approvedLeave.halfDay ? 'HALF_DAY' : 'ON_LEAVE';
        calculatedTotalMinutes = approvedLeave.halfDay ? 240 : 480;
      } else if (!firstPunchIn && !lastPunchOut) {
        status = 'ABSENT';
        calculatedTotalMinutes = 0;
      } else {
        const standardShiftMinutes = shiftDurationMinutes > 0 ? shiftDurationMinutes : 480;
        if (netMinutes > standardShiftMinutes) {
          status = 'OVERTIME';
        } else if (netMinutes >= 480 || netMinutes >= standardShiftMinutes * 0.8) {
          status = 'PRESENT';
        } else if (netMinutes >= 240 || netMinutes >= standardShiftMinutes * 0.4) {
          status = 'HALF_DAY';
        } else {
          status = 'ABSENT';
        }

        if (firstPunchIn && status === 'PRESENT') {
          const graceEnd = new Date(shiftStart.getTime() + roster.shiftTemplate.gracePeriod * 60000);
          if (firstPunchIn > graceEnd) {
            status = 'LATE';
          }
        }
      }

      await this.prisma.dailyAttendance.upsert({
        where: {
          employeeId_date: {
            employeeId,
            date: targetDate
          }
        },
        create: {
          organizationId,
          employeeId,
          date: targetDate,
          rosterId: roster.id,
          firstPunchIn,
          lastPunchOut,
          totalMinutes: calculatedTotalMinutes,
          breakMinutes,
          status
        },
        update: {
          rosterId: roster.id,
          firstPunchIn,
          lastPunchOut,
          totalMinutes: calculatedTotalMinutes,
          breakMinutes,
          status
        }
      });
    }

    await this.generateExceptions(organizationId, dateStr);
  }

  async generateExceptions(organizationId: string, dateStr: string) {
    const targetDate = new Date(dateStr);
    targetDate.setHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    const attendances = await this.prisma.dailyAttendance.findMany({
      where: {
        organizationId,
        date: {
          gte: targetDate,
          lte: endOfDay
        }
      },
      include: {
        roster: {
          include: {
            shiftTemplate: true
          }
        },
        exceptions: true
      }
    });

    for (const att of attendances) {
      if (!att.roster) continue;
      
      const shiftStart = this.parseTime(targetDate, att.roster.shiftTemplate.startTime);
      const shiftEnd = this.parseTime(targetDate, att.roster.shiftTemplate.endTime);
      
      let shiftDurationMinutes = Math.floor((shiftEnd.getTime() - shiftStart.getTime()) / 60000);
      if (shiftDurationMinutes < 0) {
        shiftDurationMinutes += 24 * 60;
      }

      const existingExceptions = new Set(att.exceptions.map(e => e.type));

      if (att.firstPunchIn) {
        const graceEnd = new Date(shiftStart.getTime() + att.roster.shiftTemplate.gracePeriod * 60000);
        if (att.firstPunchIn > graceEnd) {
          const lateMins = Math.floor((att.firstPunchIn.getTime() - shiftStart.getTime()) / 60000);
          if (!existingExceptions.has('LATE_IN')) {
            await this.prisma.attendanceException.create({
              data: {
                organizationId,
                dailyAttendanceId: att.id,
                type: 'LATE_IN',
                minutes: lateMins,
                status: 'PENDING'
              }
            });
          }
        }
      }

      if (att.lastPunchOut) {
        if (att.lastPunchOut < shiftEnd) {
          const earlyMins = Math.floor((shiftEnd.getTime() - att.lastPunchOut.getTime()) / 60000);
          if (earlyMins > 0 && !existingExceptions.has('EARLY_OUT')) {
            await this.prisma.attendanceException.create({
              data: {
                organizationId,
                dailyAttendanceId: att.id,
                type: 'EARLY_OUT',
                minutes: earlyMins,
                status: 'PENDING'
              }
            });
          }
        }
      }

      if ((att.firstPunchIn && !att.lastPunchOut) || (!att.firstPunchIn && att.lastPunchOut)) {
        if (!existingExceptions.has('MISSED_PUNCH')) {
          await this.prisma.attendanceException.create({
            data: {
              organizationId,
              dailyAttendanceId: att.id,
              type: 'MISSED_PUNCH',
              minutes: 0,
              status: 'PENDING'
            }
          });
        }
      }

      const netWorked = Math.max(0, att.totalMinutes - att.breakMinutes);
      if (netWorked > shiftDurationMinutes) {
        const extra = netWorked - shiftDurationMinutes;
        if (!existingExceptions.has('OVERTIME')) {
          await this.prisma.attendanceException.create({
            data: {
              organizationId,
              dailyAttendanceId: att.id,
              type: 'OVERTIME',
              minutes: extra,
              status: 'PENDING'
            }
          });
        }
      }
    }
  }

  async processRange(organizationId: string, startDateStr: string, endDateStr: string) {
    const start = new Date(startDateStr);
    const end = new Date(endDateStr);
    
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const dateStr = d.toISOString().split('T')[0];
      await this.processDay(organizationId, dateStr);
    }
  }
}
