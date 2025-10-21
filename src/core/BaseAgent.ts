import { AgentTask, AgentResult, AgentStatus, AgentConfig } from './types';
import { v4 as uuidv4 } from 'uuid';

export abstract class BaseAgent {
  protected name: string;
  protected role: string;
  protected status: AgentStatus;
  protected config: AgentConfig;

  constructor(config: AgentConfig) {
    this.name = config.name;
    this.role = config.role;
    this.status = AgentStatus.IDLE;
    this.config = config;
  }

  public async process(task: AgentTask): Promise<AgentResult> {
    const startTime = Date.now();
    this.status = AgentStatus.WORKING;

    try {
      if (!this.validate(task)) {
        throw new Error(`Invalid task for agent ${this.name}`);
      }

      const result = await this.execute(task);
      this.status = AgentStatus.COMPLETED;

      return {
        success: true,
        data: result,
        agentName: this.name,
        processingTime: Date.now() - startTime,
      };
    } catch (error) {
      this.status = AgentStatus.ERROR;
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        agentName: this.name,
        processingTime: Date.now() - startTime,
      };
    } finally {
      this.status = AgentStatus.IDLE;
    }
  }

  protected abstract execute(task: AgentTask): Promise<any>;

  protected abstract validate(task: AgentTask): boolean;

  public getStatus(): AgentStatus {
    return this.status;
  }

  public getName(): string {
    return this.name;
  }

  public getConfig(): AgentConfig {
    return this.config;
  }

  protected createTaskId(): string {
    return uuidv4();
  }
}
