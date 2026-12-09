/**
 * GymDeck Owner Mobile - WhatsApp Communication Hub API Service
 * Interacts with /v1/owner/whatsapp endpoints on the GymDeck Gateway.
 * Complete parity with desktop frontend/whatsappApi.js
 */

import { apiClient } from './client';
import { ApiResponse } from '../../types';

export interface WhatsAppConnectionState {
  status?: 'CONNECTED' | 'DISCONNECTED' | 'CONNECTING' | 'QR_READY' | 'FAILED' | 'UNKNOWN' | string;
  connectionStatus?: 'CONNECTED' | 'DISCONNECTED' | 'CONNECTING' | 'QR_READY' | 'FAILED' | 'UNKNOWN' | string;
  phoneNumber?: string | null;
  businessPhoneNumber?: string | null;
  pushname?: string;
  displayName?: string;
  platform?: string;
  battery?: number;
  plugged?: boolean;
  qrCode?: string | null;
  lastConnectedAt?: string;
  connectedAt?: string | Date;
  lastVerifiedAt?: string | Date;
  error?: string;
  ownerMessage?: string;
  isLive?: boolean;
}

export interface WhatsAppTemplate {
  id: string;
  intent: string;
  title: string;
  body: string;
  isUsable: boolean;
}

export interface WhatsAppOverview {
  connection: WhatsAppConnectionState;
  stats?: {
    totalSent?: number;
    delivered?: number;
    read?: number;
    failed?: number;
    queued?: number;
  };
  consentCount?: number;
  totalMembers?: number;
}

export interface WhatsAppAudienceMember {
  id: string;
  fullName: string;
  phone: string;
  memberCode?: string;
  membershipStatus?: string;
  planName?: string;
  expiresAt?: string;
  trainerName?: string;
  whatsappConsent?: boolean;
  photoUrl?: string | null;
  gender?: string | null;
}

export interface WhatsAppRecipientSummary {
  memberId?: string;
  name: string;
  phoneMasked?: string | null;
  photoUrl?: string | null;
  status?: string;
  deliveredAt?: string | null;
}

export interface WhatsAppMessageJob {
  id: string;
  batchId?: string;
  memberId?: string;
  recipientName?: string;
  recipientPhoto?: string | null;
  recipientMasked?: string | null;
  recipients?: WhatsAppRecipientSummary[];
  title?: string;
  body?: string;
  preview?: string;
  intent?: string;
  templateName?: string | null;
  status?: string;
  deliveryStatus?: string;
  totalRecipients?: number;
  sentCount?: number;
  failedCount?: number;
  deliveredCount?: number;
  failureCode?: string | null;
  failureReason?: string | null;
  createdAt: string;
  submittedAt?: string | null;
  deliveredAt?: string | null;
  readAt?: string | null;
}

export interface WhatsAppAutomationRule {
  id: string;
  triggerEvent: string;
  title: string;
  description: string;
  enabled: boolean;
  templateId?: string;
  delayMinutes?: number;
}

let cachedWhatsAppConnection: WhatsAppConnectionState | null = null;

export const ownerWhatsAppService = {
  getCachedConnection: (): WhatsAppConnectionState | null => cachedWhatsAppConnection,

  clearCachedConnection: (): void => {
    cachedWhatsAppConnection = null;
  },

  getConnection: async (): Promise<WhatsAppConnectionState> => {
    const res = await apiClient.get<ApiResponse<WhatsAppConnectionState>>('/owner/whatsapp/connection');
    const raw = (res.data as any).data || (res.data as any);
    if (!raw) {
      const fallback: WhatsAppConnectionState = { status: 'DISCONNECTED', connectionStatus: 'DISCONNECTED' };
      cachedWhatsAppConnection = fallback;
      return fallback;
    }
    const status = raw.connectionStatus || raw.status || (raw.isLive ? 'CONNECTED' : 'DISCONNECTED');
    const phoneNumber = raw.businessPhoneNumber || raw.phoneNumber || null;
    const normalized: WhatsAppConnectionState = {
      ...raw,
      status,
      connectionStatus: status,
      phoneNumber,
      businessPhoneNumber: phoneNumber,
    };
    cachedWhatsAppConnection = normalized;
    return normalized;
  },

  getPrerequisites: async (): Promise<any> => {
    const res = await apiClient.get<ApiResponse<any>>('/owner/whatsapp/prerequisites');
    return (res.data as any).data || (res.data as any);
  },

  connect: async (): Promise<any> => {
    const res = await apiClient.post<ApiResponse<any>>('/owner/whatsapp/connection/connect', {});
    return (res.data as any).data || (res.data as any);
  },

  requestPairingCode: async (phoneNumber: string): Promise<{
    pairingCode: string;
    status: string;
    connectionStatus: string;
    expiresInSeconds: number;
  }> => {
    const res = await apiClient.post<ApiResponse<{
      pairingCode: string;
      status: string;
      connectionStatus: string;
      expiresInSeconds: number;
    }>>('/owner/whatsapp/connection/pairing-code', { phoneNumber });
    return (res.data as any).data || (res.data as any);
  },

  checkPhoneNumber: async (
    phoneNumber: string,
  ): Promise<{ available: boolean; inUseByAnotherAccount: boolean; message?: string }> => {
    const res = await apiClient.post<
      ApiResponse<{ available: boolean; inUseByAnotherAccount: boolean; message?: string }>
    >('/owner/whatsapp/connection/check-number', { phoneNumber });
    return (res.data as any).data || (res.data as any);
  },

  verifyConnection: async (): Promise<any> => {
    const res = await apiClient.post<ApiResponse<any>>('/owner/whatsapp/connection/verify', {});
    return (res.data as any).data || (res.data as any);
  },

  disconnect: async (): Promise<any> => {
    const res = await apiClient.post<ApiResponse<any>>('/owner/whatsapp/connection/disconnect', {});
    return (res.data as any).data || (res.data as any);
  },

  getOverview: async (): Promise<WhatsAppOverview> => {
    const res = await apiClient.get<ApiResponse<WhatsAppOverview>>('/owner/whatsapp/overview');
    return (res.data as any).data || (res.data as any);
  },

  getTemplates: async (): Promise<WhatsAppTemplate[]> => {
    const res = await apiClient.get<ApiResponse<WhatsAppTemplate[]>>('/owner/whatsapp/templates');
    return (res.data as any).data || (res.data as any) || [];
  },

  getAudience: async (params?: { mode?: string; status?: string; limit?: number; search?: string }): Promise<{ members: WhatsAppAudienceMember[]; total: number }> => {
    const res = await apiClient.get<ApiResponse<any>>('/owner/whatsapp/audience', { params });
    const d = (res.data as any).data || (res.data as any);
    return {
      members: d?.members || [],
      total: d?.total || 0,
    };
  },

  preview: async (payload: {
    templateId?: string;
    intent?: string;
    body?: string;
    memberId?: string;
    memberIds?: string[];
    mode?: 'SELECTED' | 'ALL';
  }): Promise<any> => {
    const memberIds = payload.memberIds || (payload.memberId ? [payload.memberId] : undefined);
    const bodyPayload = {
      audience: {
        mode: memberIds && memberIds.length > 0 ? 'SELECTED' : (payload.mode || 'ALL'),
        memberIds: memberIds && memberIds.length > 0 ? memberIds : undefined,
      },
      body: payload.body,
      intent: payload.intent,
      templateId: payload.templateId,
    };
    const res = await apiClient.post<ApiResponse<any>>('/owner/whatsapp/messages/preview', bodyPayload);
    return (res.data as any).data || (res.data as any);
  },

  send: async (payload: {
    templateId?: string;
    intent?: string;
    body?: string;
    memberIds?: string[];
    mode?: 'SELECTED' | 'ALL';
    title?: string;
    confirm?: boolean;
    clientBatchId?: string;
  }): Promise<any> => {
    const memberIds = payload.memberIds;
    const bodyPayload = {
      audience: {
        mode: memberIds && memberIds.length > 0 ? 'SELECTED' : (payload.mode || 'ALL'),
        memberIds: memberIds && memberIds.length > 0 ? memberIds : undefined,
      },
      body: payload.body,
      intent: payload.intent,
      templateId: payload.templateId,
      confirm: payload.confirm ?? true,
      clientBatchId: payload.clientBatchId,
    };
    const res = await apiClient.post<ApiResponse<any>>('/owner/whatsapp/messages/send', bodyPayload);
    return (res.data as any).data || (res.data as any);
  },

  sendReceiptPdf: async (payload: {
    phone: string;
    memberName?: string;
    caption?: string;
    pdfBase64: string;
    fileName: string;
  }): Promise<any> => {
    const res = await apiClient.post<ApiResponse<any>>('/owner/whatsapp/receipt/send', payload);
    return (res.data as any).data || (res.data as any);
  },

  getMessages: async (params?: { limit?: number; offset?: number; status?: string }): Promise<{ items: WhatsAppMessageJob[]; total: number }> => {
    const res = await apiClient.get<ApiResponse<any>>('/owner/whatsapp/messages', { params });
    const d = (res.data as any).data || (res.data as any);
    return {
      items: d?.items || d?.messages || [],
      total: d?.total || 0,
    };
  },

  cancelMessage: async (id: string): Promise<any> => {
    const res = await apiClient.post<ApiResponse<any>>(`/owner/whatsapp/messages/${id}/cancel`, {});
    return (res.data as any).data || (res.data as any);
  },

  deleteMessage: async (id: string): Promise<any> => {
    const res = await apiClient.delete<ApiResponse<any>>(`/owner/whatsapp/messages/${id}`);
    return (res.data as any).data || (res.data as any);
  },

  getConsents: async (search?: string): Promise<any> => {
    const res = await apiClient.get<ApiResponse<any>>('/owner/whatsapp/consents', { params: { search } });
    return (res.data as any).data || (res.data as any);
  },

  setConsent: async (memberId: string, status: string, source: string): Promise<any> => {
    const res = await apiClient.put<ApiResponse<any>>(`/owner/whatsapp/consents/${memberId}`, { status, source });
    return (res.data as any).data || (res.data as any);
  },

  getAutomation: async (): Promise<{ rules: WhatsAppAutomationRule[] }> => {
    const res = await apiClient.get<ApiResponse<any>>('/owner/whatsapp/automation');
    const d = (res.data as any).data || (res.data as any);
    return { rules: d?.rules || [] };
  },

  saveAutomation: async (rules: WhatsAppAutomationRule[]): Promise<any> => {
    const res = await apiClient.put<ApiResponse<any>>('/owner/whatsapp/automation', { rules });
    return (res.data as any).data || (res.data as any);
  },
};
