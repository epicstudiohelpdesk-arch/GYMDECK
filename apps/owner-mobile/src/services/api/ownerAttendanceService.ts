/**
 * GymDeck Owner Mobile - Attendance API Service
 */

import { apiClient } from './client';
import {
  ApiResponse,
  DailyAttendanceResponse,
  AttendanceStatsResponse,
  CheckInInput,
  ManualAttendanceInput,
  AttendanceItem,
} from '../../types';

const DEV_ATTENDANCE_ITEMS: any[] = [];

const DEV_ATTENDANCE_STATS: any = {
  activeNow: 42,
  totalToday: 218,
  peakHour: '18:00 - 19:00',
  averageDurationMinutes: 68,
};

export class OwnerAttendanceService {
  /**
   * 1. Get Daily Attendance List & Search
   */
  public static async getDailyAttendance(
    date?: string,
    limit = 50,
    offset = 0,
    query?: string
  ): Promise<DailyAttendanceResponse> {
    try {
      const response = await apiClient.get<ApiResponse<DailyAttendanceResponse>>(
        '/owner/attendance',
        {
          params: {
            date,
            limit,
            offset,
            query: query?.trim() || undefined,
          },
        }
      );
      return response.data.data;
    } catch (err) {
      if (__DEV__) {
        return {
          items: DEV_ATTENDANCE_ITEMS,
          total: DEV_ATTENDANCE_ITEMS.length,
          activeNow: 42,
          date: date || new Date().toISOString().split('T')[0],
        } as any;
      }
      throw err;
    }
  }

  /**
   * 2. Check In Member (1-Tap / Code Lookup)
   */
  public static async checkInMember(data: CheckInInput): Promise<any> {
    const response = await apiClient.post<ApiResponse<any>>(
      '/owner/attendance/check-in',
      data
    );
    return response.data.data;
  }

  /**
   * 3. Record Manual Attendance
   */
  public static async recordManualAttendance(data: ManualAttendanceInput): Promise<any> {
    const response = await apiClient.post<ApiResponse<any>>(
      '/owner/attendance/manual',
      data
    );
    return response.data.data;
  }

  /**
   * 4. Member Check-Out
   */
  public static async checkOutMember(
    attendanceId: string,
    checkOutTime?: string
  ): Promise<AttendanceItem> {
    const response = await apiClient.patch<ApiResponse<AttendanceItem>>(
      `/owner/attendance/${attendanceId}/checkout`,
      { checkOutTime }
    );
    return response.data.data;
  }

  /**
   * 5. Get Attendance Stats & KPIs
   */
  public static async getAttendanceStats(date?: string): Promise<AttendanceStatsResponse> {
    try {
      const response = await apiClient.get<ApiResponse<AttendanceStatsResponse>>(
        '/owner/attendance/stats',
        { params: { date } }
      );
      return response.data.data;
    } catch (err) {
      if (__DEV__) {
        return DEV_ATTENDANCE_STATS;
      }
      throw err;
    }
  }

  /**
   * 6. Get or Create Permanent Gym Check-In QR Pass
   */
  public static async getCheckInQrPass(): Promise<{
    id: string;
    gymId: string;
    checkinCode: string;
    qrToken: string;
    qrPayload: string;
    createdAt?: string;
    updatedAt?: string;
  }> {
    const response = await apiClient.get<
      ApiResponse<{
        id: string;
        gymId: string;
        checkinCode: string;
        qrToken: string;
        qrPayload: string;
        createdAt?: string;
        updatedAt?: string;
      }>
    >('/owner/check-in-qr');
    return response.data.data;
  }
}
