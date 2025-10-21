export interface AgentTask {
  id: string;
  type: string;
  input: any;
  timestamp: Date;
  metadata?: Record<string, any>;
}

export interface AgentResult {
  success: boolean;
  data?: any;
  error?: string;
  agentName: string;
  processingTime: number;
  metadata?: Record<string, any>;
}

export enum AgentStatus {
  IDLE = 'idle',
  WORKING = 'working',
  ERROR = 'error',
  COMPLETED = 'completed'
}

export interface AgentCapabilities {
  name: string;
  description: string;
  supportedIntents?: string[];
}

export interface AgentConfig {
  name: string;
  role: string;
  capabilities: AgentCapabilities[];
  timeout: number;
  retryAttempts: number;
}

export interface IntentClassification {
  intent: string;
  confidence: number;
  suggestedAgent: string;
  requiresEscalation: boolean;
}

export interface OrderReturn {
  orderId: string;
  customerId: string;
  items: ReturnItem[];
  reason: string;
  requestDate: Date;
}

export interface ReturnItem {
  productId: string;
  quantity: number;
  price: number;
}

export interface ReturnProcessingResult {
  returnId: string;
  status: 'approved' | 'rejected' | 'pending_review';
  refundAmount?: number;
  message: string;
}

export interface EscalationRequest {
  requestId: string;
  category: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  context: any;
  reason: string;
  timestamp: Date;
}

export interface EscalationResult {
  escalationId: string;
  ticketCreated: boolean;
  ticketId?: string;
  estimatedResponseTime?: string;
  message: string;
}
