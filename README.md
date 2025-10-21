# Multi-Agent API System

A TypeScript-based multi-agent system with intelligent routing, human escalation, and order returns processing.

## Features

### Three Specialized Agents

1. **IntentRoutingAgent** - Routes user requests by intent classification
   - Analyzes natural language input
   - Classifies user intent with confidence scoring
   - Routes to appropriate specialized agent
   - Supports multiple intent patterns

2. **HumanEscalationAgent** - Escalates complex requests to human support
   - Priority assessment (low, medium, high, critical)
   - Support ticket creation
   - Multi-channel notifications (webhook, email, Slack)
   - Queue management

3. **OrderReturnsAgent** - Processes order return requests
   - Validates returns against policy
   - Calculates refunds with configurable rules
   - Auto-approves eligible returns
   - Tracks return history

## Architecture

```
┌─────────────────┐
│   API Request   │
└────────┬────────┘
         │
         ▼
┌─────────────────────────┐
│  AgentOrchestrator      │
└────────┬────────────────┘
         │
         ▼
┌─────────────────────────┐
│  IntentRoutingAgent     │
│  (Classifies Intent)    │
└────────┬────────────────┘
         │
    ┌────┴────────────────────┐
    │                         │
    ▼                         ▼
┌───────────────┐    ┌────────────────────┐
│ OrderReturns  │    │ HumanEscalation   │
│ Agent         │    │ Agent              │
└───────────────┘    └────────────────────┘
```

## Installation

```bash
npm install
```

## Configuration

Copy `.env.example` to `.env` and configure:

```env
PORT=3000
NODE_ENV=development
ANTHROPIC_API_KEY=your_api_key_here
AGENT_TIMEOUT_MS=30000
LOG_LEVEL=info
ESCALATION_WEBHOOK_URL=https://your-webhook.com
ESCALATION_EMAIL=support@example.com
```

## Usage

### Start the Server

Development mode:
```bash
npm run dev
```

Production mode:
```bash
npm run build
npm start
```

### API Endpoints

#### 1. Chat Endpoint (Auto-routing)
Process natural language requests with automatic intent routing.

```bash
POST /api/chat
Content-Type: application/json

{
  "message": "I want to return my order"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "returnId": "...",
    "status": "approved",
    "refundAmount": 99.99,
    "message": "Return approved..."
  },
  "agent": "OrderReturnsAgent",
  "processingTime": 123
}
```

#### 2. Order Returns Endpoint
Direct access to order returns processing.

```bash
POST /api/returns
Content-Type: application/json

{
  "orderId": "ORD-12345",
  "customerId": "CUST-789",
  "items": [
    {
      "productId": "PROD-001",
      "quantity": 1,
      "price": 99.99
    }
  ],
  "reason": "defective",
  "requestDate": "2025-10-15"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "returnId": "uuid-here",
    "status": "approved",
    "refundAmount": 99.99,
    "message": "Return approved. Refund of $99.99 will be processed within 3-5 business days."
  },
  "agent": "OrderReturnsAgent",
  "processingTime": 45
}
```

#### 3. Human Escalation Endpoint
Escalate requests to human support.

```bash
POST /api/escalate
Content-Type: application/json

{
  "message": "I need to speak with a manager",
  "category": "complaint",
  "customerId": "CUST-789",
  "sessionId": "session-123"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "escalationId": "uuid-here",
    "ticketCreated": true,
    "ticketId": "TICKET-1234567890-ABC",
    "estimatedResponseTime": "1-2 hours",
    "message": "Your request has been escalated..."
  },
  "agent": "HumanEscalationAgent",
  "processingTime": 78
}
```

#### 4. List All Agents
Get information about all available agents.

```bash
GET /api/agents
```

**Response:**
```json
{
  "agents": [
    {
      "name": "IntentRoutingAgent",
      "role": "intent_classification_and_routing",
      "capabilities": [...],
      "status": "idle"
    },
    ...
  ],
  "count": 3
}
```

#### 5. Agent Status
Check the status of a specific agent.

```bash
GET /api/agents/OrderReturnsAgent/status
```

#### 6. Health Check

```bash
GET /health
```

## Example Use Cases

### 1. Natural Language Return Request

```bash
curl -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "I received a damaged product and want to return it"}'
```

The system will:
1. Classify intent as "order_return"
2. Route to OrderReturnsAgent
3. Process the return request

### 2. Automatic Escalation

```bash
curl -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "This is unacceptable! I need to speak to a manager immediately!"}'
```

The system will:
1. Detect escalation intent and urgency
2. Route to HumanEscalationAgent
3. Create high-priority ticket
4. Notify support team

### 3. Direct Return Processing

```bash
curl -X POST http://localhost:3000/api/returns \
  -H "Content-Type: application/json" \
  -d '{
    "orderId": "ORD-12345",
    "customerId": "CUST-789",
    "items": [{"productId": "PROD-001", "quantity": 1, "price": 49.99}],
    "reason": "not_as_described"
  }'
```

## Agent Configuration

### Return Policy Configuration

Customize the OrderReturnsAgent policy:

```typescript
const orderReturnsAgent = new OrderReturnsAgent({
  maxReturnDays: 30,        // Return window in days
  refundPercentage: 100,    // Percentage of refund
  restockingFee: 0,         // Restocking fee amount
  autoApprovalThreshold: 200 // Max amount for auto-approval
});
```

### Escalation Configuration

Configure HumanEscalationAgent notifications:

```typescript
const escalationAgent = new HumanEscalationAgent({
  webhookUrl: 'https://your-webhook.com',
  emailAddress: 'support@example.com',
  slackWebhook: 'https://hooks.slack.com/...',
  ticketingSystemUrl: 'https://tickets.example.com'
});
```

## Intent Patterns

The IntentRoutingAgent recognizes these intent patterns:

- **order_return**: return, refund, send back, exchange
- **human_escalation**: speak to human, manager, representative
- **order_status**: order status, tracking, where is my order
- **product_inquiry**: product, availability, in stock, price
- **general_inquiry**: help, question, information

You can add custom patterns:

```typescript
routingAgent.addIntentPattern('custom_intent', /pattern/i);
```

## Development

### Project Structure

```
agentAPI/
├── src/
│   ├── agents/
│   │   ├── IntentRoutingAgent.ts
│   │   ├── HumanEscalationAgent.ts
│   │   └── OrderReturnsAgent.ts
│   ├── core/
│   │   ├── BaseAgent.ts
│   │   ├── AgentOrchestrator.ts
│   │   └── types.ts
│   └── server.ts
├── package.json
├── tsconfig.json
└── README.md
```

### Building

```bash
npm run build
```

### Testing

```bash
npm test
```

### Linting

```bash
npm run lint
```

## License

MIT
