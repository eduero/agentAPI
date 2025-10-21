import { BaseAgent } from '../core/BaseAgent';
import { AgentTask, OrderReturn, ReturnProcessingResult } from '../core/types';
import { v4 as uuidv4 } from 'uuid';

export interface ReturnPolicy {
  maxReturnDays: number;
  refundPercentage: number;
  restockingFee: number;
  autoApprovalThreshold: number;
}

export class OrderReturnsAgent extends BaseAgent {
  private returnPolicy: ReturnPolicy;
  private processedReturns: Map<string, ReturnProcessingResult>;
  private approvedReasons: Set<string>;

  constructor(policy?: ReturnPolicy) {
    super({
      name: 'OrderReturnsAgent',
      role: 'order_return_processing',
      capabilities: [
        {
          name: 'return_validation',
          description: 'Validates return requests against policy',
        },
        {
          name: 'refund_calculation',
          description: 'Calculates refund amounts based on policy',
        },
        {
          name: 'auto_approval',
          description: 'Automatically approves eligible returns',
        },
      ],
      timeout: 15000,
      retryAttempts: 2,
    });

    this.returnPolicy = policy || {
      maxReturnDays: 30,
      refundPercentage: 100,
      restockingFee: 0,
      autoApprovalThreshold: 200,
    };

    this.processedReturns = new Map();
    this.approvedReasons = new Set([
      'defective',
      'wrong_item',
      'not_as_described',
      'changed_mind',
      'size_issue',
      'quality_issue',
      'damaged',
    ]);
  }

  protected async execute(task: AgentTask): Promise<ReturnProcessingResult> {
    const orderReturn: OrderReturn = this.parseReturnRequest(task.input);

    console.log(`[${this.name}] Processing return for order: ${orderReturn.orderId}`);

    const validation = this.validateReturn(orderReturn);

    if (!validation.isValid) {
      return {
        returnId: uuidv4(),
        status: 'rejected',
        message: validation.reason || 'Return request does not meet policy requirements',
      };
    }

    const refundAmount = this.calculateRefund(orderReturn);

    const shouldAutoApprove = this.shouldAutoApprove(orderReturn, refundAmount);

    const result: ReturnProcessingResult = {
      returnId: uuidv4(),
      status: shouldAutoApprove ? 'approved' : 'pending_review',
      refundAmount,
      message: shouldAutoApprove
        ? `Return approved. Refund of $${refundAmount.toFixed(2)} will be processed within 3-5 business days.`
        : `Return request received and is pending manual review. You will be notified within 24 hours.`,
    };

    this.processedReturns.set(result.returnId, result);

    console.log(`[${this.name}] Return ${result.returnId} - Status: ${result.status}`);

    return result;
  }

  protected validate(task: AgentTask): boolean {
    const input = task.input;
    return (
      input &&
      (input.orderId || input.order_id) &&
      (input.customerId || input.customer_id)
    );
  }

  private parseReturnRequest(input: any): OrderReturn {
    return {
      orderId: input.orderId || input.order_id,
      customerId: input.customerId || input.customer_id,
      items: input.items || [],
      reason: (input.reason || '').toLowerCase().replace(/\s+/g, '_'),
      requestDate: input.requestDate ? new Date(input.requestDate) : new Date(),
    };
  }

  private validateReturn(orderReturn: OrderReturn): { isValid: boolean; reason?: string } {
    if (!orderReturn.items || orderReturn.items.length === 0) {
      return { isValid: false, reason: 'No items specified for return' };
    }

    const daysSincePurchase = this.getDaysSincePurchase(orderReturn.requestDate);
    if (daysSincePurchase > this.returnPolicy.maxReturnDays) {
      return {
        isValid: false,
        reason: `Return window expired. Returns must be initiated within ${this.returnPolicy.maxReturnDays} days of purchase.`,
      };
    }

    if (!this.approvedReasons.has(orderReturn.reason) && orderReturn.reason) {
      console.log(`[${this.name}] Unusual return reason: ${orderReturn.reason}`);
    }

    return { isValid: true };
  }

  private calculateRefund(orderReturn: OrderReturn): number {
    const totalAmount = orderReturn.items.reduce((sum, item) => {
      return sum + item.price * item.quantity;
    }, 0);

    let refundAmount = totalAmount * (this.returnPolicy.refundPercentage / 100);

    if (this.returnPolicy.restockingFee > 0) {
      refundAmount -= this.returnPolicy.restockingFee;
    }

    return Math.max(0, refundAmount);
  }

  private shouldAutoApprove(orderReturn: OrderReturn, refundAmount: number): boolean {
    const isWithinThreshold = refundAmount <= this.returnPolicy.autoApprovalThreshold;

    const hasApprovedReason = this.approvedReasons.has(orderReturn.reason);

    const isWithinWindow = this.getDaysSincePurchase(orderReturn.requestDate) <= this.returnPolicy.maxReturnDays;

    return isWithinThreshold && hasApprovedReason && isWithinWindow;
  }

  private getDaysSincePurchase(requestDate: Date): number {
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - requestDate.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  }

  public getProcessedReturns(): Map<string, ReturnProcessingResult> {
    return new Map(this.processedReturns);
  }

  public updatePolicy(policy: Partial<ReturnPolicy>): void {
    this.returnPolicy = { ...this.returnPolicy, ...policy };
  }

  public addApprovedReason(reason: string): void {
    this.approvedReasons.add(reason.toLowerCase().replace(/\s+/g, '_'));
  }

  public getReturnById(returnId: string): ReturnProcessingResult | undefined {
    return this.processedReturns.get(returnId);
  }
}
