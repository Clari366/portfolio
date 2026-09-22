import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { VerificationService } from '../verification/verification.service.js';

@Injectable()
export class AttendanceService {
  constructor(
    private prisma: PrismaService,
    private verificationService: VerificationService
  ) {}

  async punch(organizationId: string, employeeId: string, punchData: any) {
    let isVerified = false;

    // Verify Geofence if lat/long and site are provided
    if (punchData.siteId && punchData.latitude && punchData.longitude) {
      const site = await this.prisma.site.findUnique({
        where: { id: punchData.siteId }
      });
      
      if (site && site.latitude && site.longitude && site.radiusMeters) {
        const geoCheck = this.verificationService.verifyGeofence(
          punchData.latitude, 
          punchData.longitude, 
          site.latitude, 
          site.longitude, 
          site.radiusMeters
        );
        isVerified = geoCheck.isWithin;
        
        if (!isVerified) {
          throw new BadRequestException(`Punch rejected: Location is ${geoCheck.distance.toFixed(0)}m from site (max allowed: ${site.radiusMeters}m).`);
        }
      }
    }

    // Simulate Face Liveness Verification if image provided
    if (punchData.faceImageBase64) {
      const cleanBase64 = punchData.faceImageBase64.replace(/^data:image\/\w+;base64,/, '');
      const faceCheck = await this.verificationService.verifyFaceLiveness(
        Buffer.from(cleanBase64, 'base64'),
        employeeId
      );
      if (!faceCheck.isVerified) {
        throw new BadRequestException('Punch rejected: Face liveness verification failed.');
      }
      isVerified = true;
    }

    const punchTime = punchData.punchTime ? new Date(punchData.punchTime) : new Date();
    const pType = punchData.punchType || punchData.type || 'IN';

    const punchRecord = await this.prisma.timePunch.create({
      data: {
        organizationId,
        employeeId,
        punchType: pType,
        punchTime,
        latitude: punchData.latitude,
        longitude: punchData.longitude,
        siteId: punchData.siteId,
        deviceInfo: punchData.deviceInfo || 'Biometric Punch Device',
        isVerified
      }
    });

    // Automatically synchronize or create DailyAttendance record with 8-hour calculation
    try {
      const dayStart = new Date(punchTime);
      dayStart.setUTCHours(0, 0, 0, 0);
      const dayEnd = new Date(dayStart);
      dayEnd.setUTCHours(23, 59, 59, 999);

      // Fetch all punches for this employee on this date
      const allPunches = await this.prisma.timePunch.findMany({
        where: {
          organizationId,
          employeeId,
          punchTime: { gte: dayStart, lte: dayEnd },
        },
        orderBy: { punchTime: 'asc' },
      });

      const inPunches = allPunches.filter((p) => p.punchType === 'IN');
      const outPunches = allPunches.filter((p) => p.punchType === 'OUT');

      const firstPunchIn = inPunches.length > 0 ? inPunches[0].punchTime : null;
      const lastPunchOut = outPunches.length > 0 ? outPunches[outPunches.length - 1].punchTime : null;

      let totalMinutes = 0;
      if (firstPunchIn && lastPunchOut && lastPunchOut > firstPunchIn) {
        totalMinutes = Math.floor((lastPunchOut.getTime() - firstPunchIn.getTime()) / 60000);
      }

      let breakMinutes = 0;
      let breakStart: Date | null = null;
      for (const p of allPunches) {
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

      // 8-hour shift calculation rules
      let status = 'PRESENT';
      if (firstPunchIn && lastPunchOut) {
        if (netMinutes > 480) {
          status = 'OVERTIME';
        } else if (netMinutes >= 480) {
          status = 'PRESENT';
        } else if (netMinutes >= 240) {
          status = 'HALF_DAY';
        } else {
          status = 'ABSENT';
        }
      } else if (firstPunchIn && !lastPunchOut) {
        status = 'PRESENT'; // Shift in progress
      }

      const existingDaily = await this.prisma.dailyAttendance.findFirst({
        where: { employeeId, date: dayStart },
        include: { exceptions: true },
      });

      if (!existingDaily) {
        const createdDaily = await this.prisma.dailyAttendance.create({
          data: {
            organizationId,
            employeeId,
            date: dayStart,
            firstPunchIn,
            lastPunchOut,
            status,
            totalMinutes: netMinutes > 0 ? netMinutes : (firstPunchIn ? 480 : 0),
            breakMinutes,
          },
        });

        // Record overtime exception if > 480 mins
        if (netMinutes > 480) {
          await this.prisma.attendanceException.create({
            data: {
              organizationId,
              dailyAttendanceId: createdDaily.id,
              type: 'OVERTIME',
              minutes: netMinutes - 480,
              status: 'PENDING',
              notes: `Overtime worked: ${netMinutes - 480} mins beyond 8h standard shift`,
            },
          });
        }
      } else {
        // If employee was on approved leave and didn't complete punches, keep ON_LEAVE
        const finalStatus = (existingDaily.status === 'ON_LEAVE' && (!firstPunchIn || !lastPunchOut))
          ? 'ON_LEAVE'
          : status;

        const finalMinutes = finalStatus === 'ON_LEAVE'
          ? (existingDaily.totalMinutes || 480)
          : (netMinutes > 0 ? netMinutes : existingDaily.totalMinutes);

        const updatedDaily = await this.prisma.dailyAttendance.update({
          where: { id: existingDaily.id },
          data: {
            firstPunchIn: firstPunchIn || existingDaily.firstPunchIn,
            lastPunchOut: lastPunchOut || existingDaily.lastPunchOut,
            status: finalStatus,
            totalMinutes: finalMinutes,
            breakMinutes,
          },
        });

        // If overtime, record or update exception
        if (netMinutes > 480) {
          const otEx = existingDaily.exceptions.find((e) => e.type === 'OVERTIME');
          if (!otEx) {
            await this.prisma.attendanceException.create({
              data: {
                organizationId,
                dailyAttendanceId: updatedDaily.id,
                type: 'OVERTIME',
                minutes: netMinutes - 480,
                status: 'PENDING',
                notes: `Overtime worked: ${netMinutes - 480} mins beyond 8h standard shift`,
              },
            });
          } else {
            await this.prisma.attendanceException.update({
              where: { id: otEx.id },
              data: { minutes: netMinutes - 480 },
            });
          }
        }
      }
    } catch (syncErr) {
      console.warn('Daily attendance sync warning:', syncErr);
    }

    return punchRecord;
  }

  async getDailyAttendance(organizationId: string, dateStr?: string) {
    const target = dateStr ? new Date(dateStr) : new Date();
    const startOfDay = new Date(target);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(target);
    endOfDay.setHours(23, 59, 59, 999);

    return this.prisma.dailyAttendance.findMany({
      where: {
        organizationId,
        date: {
          gte: startOfDay,
          lte: endOfDay
        }
      },
      include: {
        employee: {
          include: {
            trade: true,
            contractor: true,
          }
        },
        roster: {
          include: { shiftTemplate: true }
        }
      }
    });
  }

  async getPunches(organizationId: string, employeeId: string, dateStr?: string) {
    const target = dateStr ? new Date(dateStr) : new Date();
    const startOfDay = new Date(target);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(target);
    endOfDay.setHours(23, 59, 59, 999);

    return this.prisma.timePunch.findMany({
      where: {
        organizationId,
        employeeId,
        punchTime: {
          gte: startOfDay,
          lte: endOfDay
        }
      },
      orderBy: { punchTime: 'asc' }
    });
  }

  async getMusterSummary(organizationId: string, dateStr: string) {
    const dailyRecords = await this.getDailyAttendance(organizationId, dateStr);

    const allEmployees = await this.prisma.employee.findMany({
      where: { organizationId, status: 'ACTIVE' },
      include: { trade: true, contractor: true }
    });

    const totalHeadcount = allEmployees.length;
    const presentRecords = dailyRecords.filter(r => r.status === 'PRESENT' || r.status === 'LATE');
    const lateRecords = dailyRecords.filter(r => r.status === 'LATE');
    const absentCount = Math.max(0, totalHeadcount - presentRecords.length);

    let directPresent = 0;
    let contractorPresent = 0;
    const tradeTurnoutMap: Record<string, { trade: string; present: number; total: number }> = {};

    for (const emp of allEmployees) {
      const tradeName = emp.trade?.name || 'General Construction';
      if (!tradeTurnoutMap[tradeName]) {
        tradeTurnoutMap[tradeName] = { trade: tradeName, present: 0, total: 0 };
      }
      tradeTurnoutMap[tradeName].total += 1;
    }

    for (const record of presentRecords) {
      if (record.employee.employmentType === 'DIRECT') {
        directPresent += 1;
      } else {
        contractorPresent += 1;
      }

      const tradeName = record.employee.trade?.name || 'General Construction';
      if (tradeTurnoutMap[tradeName]) {
        tradeTurnoutMap[tradeName].present += 1;
      }
    }

    const totalDirect = allEmployees.filter(e => e.employmentType === 'DIRECT').length;
    const totalContractor = allEmployees.filter(e => e.employmentType === 'CONTRACTOR').length;

    return {
      date: dateStr,
      totalHeadcount,
      presentCount: presentRecords.length,
      lateCount: lateRecords.length,
      absentCount,
      turnoutPercentage: totalHeadcount > 0 ? Math.round((presentRecords.length / totalHeadcount) * 100) : 0,
      directLabour: {
        present: directPresent,
        total: totalDirect,
      },
      contractorLabour: {
        present: contractorPresent,
        total: totalContractor,
      },
      tradeBreakdown: Object.values(tradeTurnoutMap)
    };
  }

  async exportMuster(organizationId: string, dateStr?: string, format: 'csv' | 'json' = 'json') {
    const records = await this.getDailyAttendance(organizationId, dateStr);
    
    if (format === 'csv') {
      const headers = ['Employee Code', 'Worker Name', 'Employment Type', 'Trade', 'Contractor', 'Shift', 'First In', 'Last Out', 'Minutes Worked', 'Status'];
      const rows = records.map(r => [
        `"${r.employee?.code || ''}"`,
        `"${r.employee?.firstName || ''} ${r.employee?.lastName || ''}"`,
        `"${r.employee?.employmentType || ''}"`,
        `"${r.employee?.trade?.name || 'General'}"`,
        `"${r.employee?.contractor?.name || 'Direct'}"`,
        `"${r.roster?.shiftTemplate?.name || 'Standard'}"`,
        `"${r.firstPunchIn ? r.firstPunchIn.toISOString() : '-'}"`,
        `"${r.lastPunchOut ? r.lastPunchOut.toISOString() : '-'}"`,
        r.totalMinutes,
        `"${r.status}"`
      ]);
      const csv = [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
      return { format: 'csv', data: csv, recordCount: records.length };
    }

    return {
      date: dateStr || new Date().toISOString().split('T')[0],
      recordCount: records.length,
      records
    };
  }

  async getBOCWFormD(organizationId: string, monthStr?: string, yearStr?: string, projectId?: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId }
    });

    const now = new Date();
    const year = yearStr ? parseInt(yearStr, 10) : now.getFullYear();
    const month = monthStr ? parseInt(monthStr, 10) - 1 : now.getMonth(); // 0-indexed

    const startOfMonth = new Date(year, month, 1, 0, 0, 0, 0);
    const endOfMonth = new Date(year, month + 1, 0, 23, 59, 59, 999);
    const totalDaysInMonth = new Date(year, month + 1, 0).getDate();

    let project: any = null;
    if (projectId) {
      project = await this.prisma.project.findFirst({
        where: { id: projectId, organizationId },
        include: { sites: true }
      });
    }

    const employees = await this.prisma.employee.findMany({
      where: {
        organizationId,
        status: 'ACTIVE',
        ...(projectId ? { projectAssignments: { some: { projectId } } } : {})
      },
      include: {
        trade: true,
        contractor: true,
      },
      orderBy: { code: 'asc' }
    });

    const attendances = await this.prisma.dailyAttendance.findMany({
      where: {
        organizationId,
        date: { gte: startOfMonth, lte: endOfMonth }
      }
    });

    // Map: employeeId -> dayNumber (1..N) -> status
    const attendanceMap: Record<string, Record<number, string>> = {};
    for (const att of attendances) {
      const day = new Date(att.date).getDate();
      if (!attendanceMap[att.employeeId]) {
        attendanceMap[att.employeeId] = {};
      }
      attendanceMap[att.employeeId][day] = att.status;
    }

    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];

    const workers = employees.map((emp, index) => {
      const daysRecord: Record<number, string> = {};
      let daysWorked = 0;

      for (let day = 1; day <= totalDaysInMonth; day++) {
        const currentDate = new Date(year, month, day);
        const isSunday = currentDate.getDay() === 0;
        const status = attendanceMap[emp.id]?.[day];

        if (status === 'PRESENT' || status === 'LATE') {
          daysRecord[day] = status === 'LATE' ? 'L' : 'P';
          daysWorked++;
        } else if (status === 'ABSENT') {
          daysRecord[day] = 'A';
        } else if (isSunday) {
          daysRecord[day] = 'WO';
        } else {
          daysRecord[day] = '-';
        }
      }

      return {
        serialNumber: index + 1,
        employeeId: emp.id,
        code: emp.code,
        name: `${emp.firstName} ${emp.lastName}`,
        gender: 'Male', // Default construction muster classification
        trade: emp.trade?.name || 'General Construction',
        contractor: emp.contractor?.name || 'Direct Workforce',
        employmentType: emp.employmentType,
        dailyRate: emp.dailyRate,
        dailyAttendance: daysRecord,
        totalDaysWorked: daysWorked,
        remarks: emp.employmentType === 'CONTRACTOR' ? 'Contract Labour' : 'Permanent Muster'
      };
    });

    // Generate statutory CSV format
    const headerLines = [
      `"FORM D - MUSTER ROLL"`,
      `"[See Rule 241(1)(a)(i) of Building and Other Construction Workers (RECS) Central Rules, 1998]"`,
      `"Name and Address of Establishment:","${org?.name || 'Apex Builders & Infrastructure Ltd'}"`,
      `"Project / Site:","${project?.name || 'All Active Sites'} - ${project?.code || 'Central'}"`,
      `"For the Month of:","${monthNames[month]} ${year}"`,
      `""`
    ];

    const dayHeaders = Array.from({ length: totalDaysInMonth }, (_, i) => `${i + 1}`);
    const tableHeaders = ['S.No', 'Employee Code', 'Worker Name', 'Gender', 'Designation / Trade', 'Contractor', ...dayHeaders, 'Total Days Worked', 'Remarks'];

    const dataRows = workers.map(w => [
      w.serialNumber,
      `"${w.code}"`,
      `"${w.name}"`,
      `"${w.gender}"`,
      `"${w.trade}"`,
      `"${w.contractor}"`,
      ...dayHeaders.map(d => `"${w.dailyAttendance[parseInt(d, 10)] || '-'}"`),
      w.totalDaysWorked,
      `"${w.remarks}"`
    ]);

    const csvContent = [
      ...headerLines,
      tableHeaders.join(','),
      ...dataRows.map(r => r.join(','))
    ].join('\n');

    return {
      establishment: org?.name || 'Apex Builders & Infrastructure Ltd',
      project: project?.name || 'All Active Construction Sites',
      month: monthNames[month],
      monthIndex: month + 1,
      year,
      totalDaysInMonth,
      recordCount: workers.length,
      workers,
      csvData: csvContent
    };
  }

  async getCalendarAttendance(
    organizationId: string,
    query: { month?: string; employeeId?: string; projectId?: string; siteId?: string }
  ) {
    const now = new Date();
    const monthStr = query.month || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const [year, month] = monthStr.split('-').map(Number);

    const startOfMonth = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
    const endOfMonth = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

    const whereDaily: any = {
      organizationId,
      date: {
        gte: startOfMonth,
        lte: endOfMonth,
      },
    };

    if (query.employeeId) {
      whereDaily.employeeId = query.employeeId;
    }

    if (query.projectId || query.siteId) {
      whereDaily.employee = {
        workAssignmentsAsWorker: {
          some: {
            organizationId,
            status: 'ACTIVE',
            ...(query.projectId ? { projectId: query.projectId } : {}),
            ...(query.siteId ? { siteId: query.siteId } : {}),
          },
        },
      };
    }

    // 1. Daily attendance records
    const attendances = await this.prisma.dailyAttendance.findMany({
      where: whereDaily,
      include: {
        employee: {
          include: {
            trade: true,
            contractor: true,
          },
        },
        roster: {
          include: { shiftTemplate: true },
        },
        exceptions: true,
      },
      orderBy: { date: 'asc' },
    });

    // 2. Approved leave requests in this month
    const whereLeaves: any = {
      organizationId,
      status: { in: ['APPROVED', 'HR_APPROVED'] },
      startDate: { lte: endOfMonth },
      endDate: { gte: startOfMonth },
    };
    if (query.employeeId) {
      whereLeaves.employeeId = query.employeeId;
    }

    const leaves = await this.prisma.leaveRequest.findMany({
      where: whereLeaves,
      include: {
        leaveType: true,
        employee: {
          select: { id: true, firstName: true, lastName: true, code: true },
        },
      },
    });

    // 3. Holidays in this month
    const holidays = await this.prisma.holiday.findMany({
      where: {
        organizationId,
        date: {
          gte: startOfMonth,
          lte: endOfMonth,
        },
      },
      orderBy: { date: 'asc' },
    });

    // 4. Compute monthly aggregates
    const totalRecords = attendances.length;
    const presentCount = attendances.filter((a) => a.status === 'PRESENT' || a.status === 'LATE').length;
    const halfDayCount = attendances.filter((a) => a.status === 'HALF_DAY').length;
    const overtimeCount = attendances.filter((a) => a.status === 'OVERTIME').length;
    const onLeaveCount = attendances.filter((a) => a.status === 'ON_LEAVE').length;
    const absentCount = attendances.filter((a) => a.status === 'ABSENT').length;
    const totalMinutesWorked = attendances.reduce((acc, a) => acc + (a.totalMinutes || 0), 0);

    return {
      month: monthStr,
      startOfMonth: startOfMonth.toISOString(),
      endOfMonth: endOfMonth.toISOString(),
      summary: {
        totalRecords,
        presentCount,
        halfDayCount,
        overtimeCount,
        onLeaveCount,
        absentCount,
        totalHoursWorked: (totalMinutesWorked / 60).toFixed(1),
      },
      attendances,
      leaves,
      holidays,
    };
  }
}
