/**
 * GymDeck Owner Mobile - Attendance API Service
 */

import { MMKV } from 'react-native-mmkv';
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

export interface GymCheckInQrPass {
  id: string;
  gymId: string;
  checkinCode: string;
  qrToken: string;
  qrPayload: string;
  createdAt?: string;
  updatedAt?: string;
}

const qrPassStorage = new MMKV({ id: 'gymdeck_checkin_qr_storage' });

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
  public static async getCheckInQrPass(): Promise<GymCheckInQrPass> {
    const response = await apiClient.get<ApiResponse<GymCheckInQrPass>>('/owner/check-in-qr');
    return response.data.data;
  }

  /**
   * 7. Sync & Cache Gym Check-In QR Pass (Online-first with MMKV offline cache)
   */
  public static async syncAndCacheCheckInQrPass(gymId: string): Promise<GymCheckInQrPass> {
    const cacheKey = `qr_pass_${gymId}`;
    try {
      const pass = await this.getCheckInQrPass();
      if (pass?.qrPayload) {
        qrPassStorage.set(cacheKey, JSON.stringify(pass));
        return pass;
      }
      throw new Error('Server returned an empty QR pass.');
    } catch (err) {
      const cached = qrPassStorage.getString(cacheKey);
      if (cached) {
        try {
          const parsed = JSON.parse(cached) as GymCheckInQrPass;
          if (parsed?.qrPayload) return parsed;
        } catch {
          // Ignore corrupt cache and rethrow original error
        }
      }
      throw err;
    }
  }

  public static saveCheckInQrPass(pass: GymCheckInQrPass): void {
    if (!pass?.gymId || !pass?.qrPayload) return;
    qrPassStorage.set(`qr_pass_${pass.gymId}`, JSON.stringify(pass));
  }

  public static getCachedCheckInQrPass(gymId?: string | null): GymCheckInQrPass | null {
    if (!gymId) return null;
    const cached = qrPassStorage.getString(`qr_pass_${gymId}`);
    if (!cached) return null;
    try {
      const parsed = JSON.parse(cached) as GymCheckInQrPass;
      return parsed?.qrPayload ? parsed : null;
    } catch {
      return null;
    }
  }
}
