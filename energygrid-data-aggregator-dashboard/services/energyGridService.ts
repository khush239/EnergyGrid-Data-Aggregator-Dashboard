
import { DeviceTelemetry, AggregatorState } from '../types';
import { generateSignature } from '../utils/crypto';

const API_CONFIG = {
  BASE_URL: 'http://localhost:3000',
  ENDPOINT: '/device/real/query',
  TOKEN: 'interview_token_123',
  BATCH_SIZE: 10,
  RATE_LIMIT_MS: 1050, // Slightly more than 1000 to be safe
};

/**
 * Mock implementation of the fetch call to handle environments where the 
 * actual localhost:3000 server might not be running or accessible due to CORS.
 */
const mockFetchData = async (sn_list: string[]): Promise<DeviceTelemetry[]> => {
  await new Promise(resolve => setTimeout(resolve, 200)); // Simulate network lag
  return sn_list.map(sn => ({
    sn,
    power: (Math.random() * 5).toFixed(2) + " kW",
    status: Math.random() > 0.1 ? 'Online' : 'Offline',
    last_updated: new Date().toISOString(),
  }));
};

export class EnergyGridAggregator {
  private snList: string[];
  private results: DeviceTelemetry[] = [];
  private onProgress: (progress: number, logs: any) => void;
  private onComplete: (results: DeviceTelemetry[]) => void;
  private isSimulation: boolean = false;
  private state: AggregatorState = AggregatorState.IDLE;

  constructor(
    snCount: number = 500,
    onProgress: (progress: number, logs: any) => void,
    onComplete: (results: DeviceTelemetry[]) => void,
    isSimulation: boolean = false
  ) {
    this.snList = Array.from({ length: snCount }, (_, i) => `SN-${i.toString().padStart(3, '0')}`);
    this.onProgress = onProgress;
    this.onComplete = onComplete;
    this.isSimulation = isSimulation;
  }

  public async start() {
    this.state = AggregatorState.RUNNING;
    this.results = [];
    let currentIndex = 0;

    while (currentIndex < this.snList.length && this.state === AggregatorState.RUNNING) {
      const batch = this.snList.slice(currentIndex, currentIndex + API_CONFIG.BATCH_SIZE);
      const timestamp = Date.now();
      
      try {
        let data: DeviceTelemetry[];

        if (this.isSimulation) {
          data = await mockFetchData(batch);
        } else {
          const signature = generateSignature(API_CONFIG.ENDPOINT, API_CONFIG.TOKEN, timestamp);
          
          const response = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINT}`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'timestamp': timestamp.toString(),
              'signature': signature
            },
            body: JSON.stringify({ sn_list: batch })
          });

          if (response.status === 429) {
            throw new Error("Rate limit exceeded (429)");
          }

          if (!response.ok) {
            const errBody = await response.json().catch(() => ({}));
            throw new Error(errBody.error || `HTTP error! status: ${response.status}`);
          }

          const json = await response.json();
          data = json.data;
        }

        this.results.push(...data);
        currentIndex += batch.length;

        const progressPercent = Math.round((currentIndex / this.snList.length) * 100);
        this.onProgress(progressPercent, {
          id: Date.now().toString(),
          timestamp: Date.now(),
          message: `Successfully fetched batch of ${batch.length} devices (${currentIndex}/${this.snList.length})`,
          type: 'success',
          batch
        });

        // Respect Rate Limit
        if (currentIndex < this.snList.length) {
          await new Promise(resolve => setTimeout(resolve, API_CONFIG.RATE_LIMIT_MS));
        }

      } catch (error: any) {
        console.error("Batch fetch failed:", error);
        this.onProgress(Math.round((currentIndex / this.snList.length) * 100), {
          id: Date.now().toString(),
          timestamp: Date.now(),
          message: `Batch error: ${error.message}. Retrying in 2 seconds...`,
          type: 'error'
        });
        
        // Error delay
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }

    if (this.state === AggregatorState.RUNNING) {
      this.state = AggregatorState.COMPLETED;
      this.onComplete(this.results);
    }
  }

  public stop() {
    this.state = AggregatorState.IDLE;
  }
}
