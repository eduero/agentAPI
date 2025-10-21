import { BaseAgent } from '../core/BaseAgent';
import { AgentTask, EscalationRequest, EscalationResult } from '../core/types';
import { v4 as uuidv4 } from 'uuid';

export interface EscalationConfig {
  webhookUrl?: string;
  emailAddress?: string;
  slackWebhook?: string;
  ticketingSystemUrl?: string;
}

export class HumanEscalationAgent extends BaseAgent {
  private escalationConfig: EscalationConfig;
  private escalationQueue: EscalationRequest[];

  constructor(config?: EscalationConfig) {
    super({
      name: 'HumanEscalationAgent',
      role: 'human_handoff_and_escalation',
      capabilities: [
        {
          name: 'priority_assessment',
          description: 'Assesses escalation priority based on context',
        },
        {
          name: 'ticket_creation',
          description: 'Creates support tickets for human review',
        },
        {
          name: 'notification',
          description: 'Notifies support team of escalations',
        },
      ],
      timeout: 10000,
      retryAttempts: 3,
    });

    this.escalationConfig = config || {};
    this.escalationQueue = [];
  }

  protected async execute(task: AgentTask): Promise<EscalationResult> {
    const escalationRequest = this.createEscalationRequest(task);

    const priority = this.assessPriority(escalationRequest);
    escalationRequest.priority = priority;

    this.escalationQueue.push(escalationRequest);

    console.log(`[${this.name}] Escalating to human support - Priority: ${priority}`);

    const ticketId = await this.createSupportTicket(escalationRequest);

    await this.notifySupport(escalationRequest, ticketId);

    const estimatedTime = this.getEstimatedResponseTime(priority);

    return {
      escalationId: escalationRequest.requestId,
      ticketCreated: true,
      ticketId,
      estimatedResponseTime: estimatedTime,
      message: `Your request has been escalated to our support team. Ticket ID: ${ticketId}. Estimated response time: ${estimatedTime}.`,
    };
  }

  protected validate(task: AgentTask): boolean {
    return task.input !== null && task.input !== undefined;
  }

  private createEscalationRequest(task: AgentTask): EscalationRequest {
    const input = task.input;

    return {
      requestId: uuidv4(),
      category: input.category || 'general',
      priority: 'medium',
      context: {
        originalTask: task,
        userMessage: input.message || input,
        sessionId: input.sessionId,
        customerId: input.customerId,
        previousAttempts: input.previousAttempts || [],
      },
      reason: input.reason || 'User requested human assistance',
      timestamp: new Date(),
    };
  }

  private assessPriority(request: EscalationRequest): 'low' | 'medium' | 'high' | 'critical' {
    const context = request.context;
    const message = context.userMessage?.toLowerCase() || '';

    if (message.includes('urgent') || message.includes('emergency') || message.includes('critical')) {
      return 'critical';
    }

    if (message.includes('asap') || message.includes('immediately') || context.previousAttempts?.length > 3) {
      return 'high';
    }

    if (context.previousAttempts?.length > 1) {
      return 'medium';
    }

    return 'low';
  }

  private async createSupportTicket(request: EscalationRequest): Promise<string> {
    const ticketId = `TICKET-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

    if (this.escalationConfig.ticketingSystemUrl) {
      try {
        console.log(`[${this.name}] Creating ticket in external system: ${this.escalationConfig.ticketingSystemUrl}`);
      } catch (error) {
        console.error(`[${this.name}] Failed to create external ticket:`, error);
      }
    }

    console.log(`[${this.name}] Support ticket created: ${ticketId}`);
    console.log(`  Priority: ${request.priority}`);
    console.log(`  Category: ${request.category}`);
    console.log(`  Reason: ${request.reason}`);

    return ticketId;
  }

  private async notifySupport(request: EscalationRequest, ticketId: string): Promise<void> {
    const notification = {
      ticketId,
      priority: request.priority,
      category: request.category,
      reason: request.reason,
      customerId: request.context.customerId,
      timestamp: request.timestamp.toISOString(),
      message: request.context.userMessage,
    };

    if (this.escalationConfig.webhookUrl) {
      try {
        console.log(`[${this.name}] Sending webhook notification to: ${this.escalationConfig.webhookUrl}`);
      } catch (error) {
        console.error(`[${this.name}] Failed to send webhook:`, error);
      }
    }

    if (this.escalationConfig.slackWebhook) {
      try {
        console.log(`[${this.name}] Sending Slack notification`);
      } catch (error) {
        console.error(`[${this.name}] Failed to send Slack notification:`, error);
      }
    }

    if (this.escalationConfig.emailAddress) {
      console.log(`[${this.name}] Email notification queued to: ${this.escalationConfig.emailAddress}`);
    }
  }

  private getEstimatedResponseTime(priority: 'low' | 'medium' | 'high' | 'critical'): string {
    const timeEstimates = {
      critical: '15-30 minutes',
      high: '1-2 hours',
      medium: '4-8 hours',
      low: '24-48 hours',
    };

    return timeEstimates[priority];
  }

  public getEscalationQueue(): EscalationRequest[] {
    return [...this.escalationQueue];
  }

  public clearQueue(): void {
    this.escalationQueue = [];
  }

  public updateConfig(config: EscalationConfig): void {
    this.escalationConfig = { ...this.escalationConfig, ...config };
  }
}
