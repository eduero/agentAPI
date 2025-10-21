import { BaseAgent } from '../core/BaseAgent';
import { AgentTask, IntentClassification } from '../core/types';

export class IntentRoutingAgent extends BaseAgent {
  private intentPatterns: Map<string, RegExp[]>;

  constructor() {
    super({
      name: 'IntentRoutingAgent',
      role: 'intent_classification_and_routing',
      capabilities: [
        {
          name: 'intent_detection',
          description: 'Classifies user intent from natural language input',
        },
        {
          name: 'agent_routing',
          description: 'Routes requests to appropriate specialized agents',
        },
      ],
      timeout: 5000,
      retryAttempts: 2,
    });

    this.intentPatterns = this.initializeIntentPatterns();
  }

  private initializeIntentPatterns(): Map<string, RegExp[]> {
    const patterns = new Map<string, RegExp[]>();

    // Order return patterns
    patterns.set('order_return', [
      /\breturn\b.*\border\b/i,
      /\brefund\b/i,
      /\bsend\s+back\b/i,
      /\bwant\s+to\s+return\b/i,
      /\breturn\s+policy\b/i,
      /\bexchange\b/i,
    ]);

    // Human escalation patterns
    patterns.set('human_escalation', [
      /\bspeak\s+to\s+(a\s+)?human\b/i,
      /\btalk\s+to\s+(a\s+)?(real\s+)?person\b/i,
      /\brepresentative\b/i,
      /\bmanager\b/i,
      /\bsupervisor\b/i,
      /\bnot\s+helping\b/i,
      /\bescalate\b/i,
    ]);

    // General inquiry patterns
    patterns.set('general_inquiry', [
      /\bhelp\b/i,
      /\bquestion\b/i,
      /\binformation\b/i,
      /\bhow\s+to\b/i,
      /\bwhat\s+is\b/i,
    ]);

    // Order status patterns
    patterns.set('order_status', [
      /\border\s+status\b/i,
      /\btrack(ing)?\s+(my\s+)?order\b/i,
      /\bwhere\s+is\s+my\s+order\b/i,
      /\bshipment\b/i,
      /\bdelivery\b/i,
    ]);

    // Product inquiry patterns
    patterns.set('product_inquiry', [
      /\bproduct\b/i,
      /\bitem\b/i,
      /\bavailability\b/i,
      /\bin\s+stock\b/i,
      /\bprice\b/i,
      /\bspecifications\b/i,
    ]);

    return patterns;
  }

  protected async execute(task: AgentTask): Promise<IntentClassification> {
    const userInput = task.input.message || task.input;

    if (typeof userInput !== 'string') {
      throw new Error('Input must be a string message');
    }

    const classification = this.classifyIntent(userInput);

    console.log(`[${this.name}] Classified intent: ${classification.intent} (confidence: ${classification.confidence})`);

    return classification;
  }

  protected validate(task: AgentTask): boolean {
    return task.input && (typeof task.input === 'string' || typeof task.input.message === 'string');
  }

  private classifyIntent(message: string): IntentClassification {
    const scores = new Map<string, number>();

    for (const [intent, patterns] of this.intentPatterns.entries()) {
      let matchCount = 0;
      for (const pattern of patterns) {
        if (pattern.test(message)) {
          matchCount++;
        }
      }
      if (matchCount > 0) {
        scores.set(intent, matchCount / patterns.length);
      }
    }

    if (scores.size === 0) {
      return {
        intent: 'general_inquiry',
        confidence: 0.5,
        suggestedAgent: 'GeneralInquiryAgent',
        requiresEscalation: false,
      };
    }

    const sortedIntents = Array.from(scores.entries()).sort((a, b) => b[1] - a[1]);
    const topIntent = sortedIntents[0];

    const agentMapping: Record<string, string> = {
      order_return: 'OrderReturnsAgent',
      human_escalation: 'HumanEscalationAgent',
      general_inquiry: 'GeneralInquiryAgent',
      order_status: 'OrderStatusAgent',
      product_inquiry: 'ProductInquiryAgent',
    };

    return {
      intent: topIntent[0],
      confidence: topIntent[1],
      suggestedAgent: agentMapping[topIntent[0]] || 'GeneralInquiryAgent',
      requiresEscalation: topIntent[0] === 'human_escalation' || topIntent[1] < 0.3,
    };
  }

  public addIntentPattern(intent: string, pattern: RegExp): void {
    if (!this.intentPatterns.has(intent)) {
      this.intentPatterns.set(intent, []);
    }
    this.intentPatterns.get(intent)?.push(pattern);
  }
}
