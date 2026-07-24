export interface AuditData {
  url: string;
  title: string;
  status: number;
  responseTime: number;
  contentLength: number;
  contentType: string;
  cached: boolean;
  timestamp: string;
}

export interface AuditSuccessResponse {
  success: true;
  requestId: string;
  data: AuditData;
}

export interface ApiErrorDetail {
  code: string;
  message: string;
}

export interface AuditErrorResponse {
  success: false;
  requestId: string;
  error: ApiErrorDetail;
}

export type AuditApiResponse = AuditSuccessResponse | AuditErrorResponse;

export interface HealthResponse {
  status: 'ok' | 'degraded' | 'error';
  redis: 'connected' | 'disconnected' | 'bypassed';
  uptime: number;
  timestamp: string;
}
