import { BaseAgent } from './BaseAgent';
import { AgentTask, AgentResult } from './types';
import { IntentRoutingAgent } from '../agents/IntentRoutingAgent';
import { HumanEscalationAgent } from '../agents/HumanEscalationAgent';
import { OrderReturnsAgent } from '../agents/OrderReturnsAgent';
import { v4 as uuidv4 } from 'uuid';

export class AgentOrchestrator {
  private agents: Map<string, BaseAgent>;
  private routingAgent: IntentRoutingAgent;

  constructor() {
    this.agents = new Map();
    this.routingAgent = new IntentRoutingAgent();
    this.initializeAgents();
  }

  private initializeAgents(): void {
    const humanEscalationAgent = new HumanEscalationAgent({
      webhookUrl: process.env.ESCALATION_WEBHOOK_URL,
      emailAddress: process.env.ESCALATION_EMAIL,
    });

    const orderReturnsAgent = new OrderReturnsAgent();

    this.registerAgent('IntentRoutingAgent', this.routingAgent);
    this.registerAgent('HumanEscalationAgent', humanEscalationAgent);
    this.registerAgent('OrderReturnsAgent', orderReturnsAgent);

    console.log('[AgentOrchestrator] Initialized with agents:', Array.from(this.agents.keys()));
  }

  public registerAgent(name: string, agent: BaseAgent): void {
    this.agents.set(name, agent);
    console.log(`[AgentOrchestrator] Registered agent: ${name}`);
  }

  public async processRequest(userInput: string | any, options?: { skipRouting?: boolean; targetAgent?: string }): Promise<AgentResult> {
    console.log('[AgentOrchestrator] Processing new request');

    try {
      if (options?.skipRouting && options?.targetAgent) {
        return await this.delegateToAgent(options.targetAgent, userInput);
      }

      const routingTask: AgentTask = {
        id: uuidv4(),
        type: 'intent_classification',
        input: userInput,
        timestamp: new Date(),
      };

      const routingResult = await this.routingAgent.process(routingTask);

      if (!routingResult.success) {
        console.error('[AgentOrchestrator] Routing failed:', routingResult.error);
        return routingResult;
      }

      const classification = routingResult.data;
      console.log(`[AgentOrchestrator] Routed to: ${classification.suggestedAgent} (confidence: ${classification.confidence})`);

      if (classification.requiresEscalation || classification.suggestedAgent === 'HumanEscalationAgent') {
        return await this.delegateToAgent('HumanEscalationAgent', {
          message: userInput,
          category: classification.intent,
          reason: 'Auto-routed based on intent classification',
        });
      }

      return await this.delegateToAgent(classification.suggestedAgent, userInput);
    } catch (error) {
      console.error('[AgentOrchestrator] Error processing request:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown orchestration error',
        agentName: 'AgentOrchestrator',
        processingTime: 0,
      };
    }
  }

  private async delegateToAgent(agentName: string, input: any): Promise<AgentResult> {
    const agent = this.agents.get(agentName);

    if (!agent) {
      console.warn(`[AgentOrchestrator] Agent not found: ${agentName}, escalating to human`);
      const escalationAgent = this.agents.get('HumanEscalationAgent');
      if (escalationAgent) {
        const task: AgentTask = {
          id: uuidv4(),
          type: 'escalation',
          input: {
            message: input,
            reason: `Requested agent ${agentName} not available`,
          },
          timestamp: new Date(),
        };
        return await escalationAgent.process(task);
      }

      return {
        success: false,
        error: `Agent ${agentName} not found and escalation unavailable`,
        agentName: 'AgentOrchestrator',
        processingTime: 0,
      };
    }

    const task: AgentTask = {
      id: uuidv4(),
      type: 'delegated_task',
      input,
      timestamp: new Date(),
      metadata: {
        orchestrated: true,
      },
    };

    return await agent.process(task);
  }

  public async handleOrderReturn(returnData: any): Promise<AgentResult> {
    console.log('[AgentOrchestrator] Handling order return request');
    return await this.delegateToAgent('OrderReturnsAgent', returnData);
  }

  public async escalateToHuman(escalationData: any): Promise<AgentResult> {
    console.log('[AgentOrchestrator] Handling human escalation request');
    return await this.delegateToAgent('HumanEscalationAgent', escalationData);
  }

  public getAgent(name: string): BaseAgent | undefined {
    return this.agents.get(name);
  }

  public getAllAgents(): Map<string, BaseAgent> {
    return new Map(this.agents);
  }

  public getAgentStatuses(): Record<string, string> {
    const statuses: Record<string, string> = {};
    for (const [name, agent] of this.agents.entries()) {
      statuses[name] = agent.getStatus();
    }
    return statuses;
  }
}
