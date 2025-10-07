import { logger } from './logger.js';

export interface QueueJob<T = any> {
  name: string;
  data: T;
}

export interface IQueue {
  add<T = any>(jobName: string, data: T): Promise<void>;
  close?(): Promise<void>;
}

type JobHandler<T = any> = (data: T) => Promise<void>;

export class SyncAdapter implements IQueue {
  private handlers: Map<string, JobHandler> = new Map();

  constructor() {
    logger.info('Queue initialized in sync mode (no Redis)');
  }

  registerHandler<T = any>(jobName: string, handler: JobHandler<T>): void {
    this.handlers.set(jobName, handler as JobHandler);
    logger.debug(`Registered job handler: ${jobName}`);
  }

  async add<T = any>(jobName: string, data: T): Promise<void> {
    const handler = this.handlers.get(jobName);
    
    if (!handler) {
      logger.error(`No handler registered for job: ${jobName}`);
      throw new Error(`No handler registered for job: ${jobName}`);
    }

    try {
      logger.debug(`Processing job synchronously: ${jobName}`);
      await handler(data);
      logger.debug(`Job completed: ${jobName}`);
    } catch (error) {
      logger.error(`Job failed: ${jobName}`, error as Error, { jobName, data });
      throw error;
    }
  }

  async close(): Promise<void> {
    logger.info('Closing sync queue adapter');
  }
}

const isQueueEnabled = process.env.QUEUE_ENABLED === 'true';

export const queue: IQueue = isQueueEnabled 
  ? new SyncAdapter() // In MVP, always use SyncAdapter. Future: RedisAdapter when QUEUE_ENABLED=true
  : new SyncAdapter();

export default queue;
