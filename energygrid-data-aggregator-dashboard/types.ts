
export interface DeviceTelemetry {
  sn: string;
  power: string;
  status: 'Online' | 'Offline';
  last_updated: string;
}

export interface AggregationReport {
  totalDevices: number;
  onlineCount: number;
  offlineCount: number;
  totalPowerKw: number;
  averagePowerKw: number;
  startTime: number;
  endTime?: number;
}

export interface FetchLog {
  id: string;
  timestamp: number;
  message: string;
  type: 'info' | 'success' | 'error' | 'warning';
  batch?: string[];
}

export enum AggregatorState {
  IDLE = 'IDLE',
  RUNNING = 'RUNNING',
  PAUSED = 'PAUSED',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED'
}
