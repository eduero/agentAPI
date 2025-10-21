import express, { Request, Response, NextFunction } from 'express';
import * as dotenv from 'dotenv';
import { AgentOrchestrator } from './core/AgentOrchestrator';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

const orchestrator = new AgentOrchestrator();

app.use((req: Request, res: Response, next: NextFunction) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

app.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    agents: orchestrator.getAgentStatuses(),
  });
});

app.post('/api/chat', async (req: Request, res: Response) => {
  try {
    const { message } = req.body;

    if (!message) {
      return res.status(400).json({
        error: 'Message is required',
      });
    }

    const result = await orchestrator.processRequest(message);

    res.json({
      success: result.success,
      data: result.data,
      error: result.error,
      agent: result.agentName,
      processingTime: result.processingTime,
    });
  } catch (error) {
    console.error('Error in /api/chat:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

app.post('/api/returns', async (req: Request, res: Response) => {
  try {
    const returnData = req.body;

    if (!returnData.orderId && !returnData.order_id) {
      return res.status(400).json({
        error: 'Order ID is required',
      });
    }

    if (!returnData.customerId && !returnData.customer_id) {
      return res.status(400).json({
        error: 'Customer ID is required',
      });
    }

    const result = await orchestrator.handleOrderReturn(returnData);

    res.json({
      success: result.success,
      data: result.data,
      error: result.error,
      agent: result.agentName,
      processingTime: result.processingTime,
    });
  } catch (error) {
    console.error('Error in /api/returns:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

app.post('/api/escalate', async (req: Request, res: Response) => {
  try {
    const escalationData = req.body;

    const result = await orchestrator.escalateToHuman(escalationData);

    res.json({
      success: result.success,
      data: result.data,
      error: result.error,
      agent: result.agentName,
      processingTime: result.processingTime,
    });
  } catch (error) {
    console.error('Error in /api/escalate:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

app.get('/api/agents', (req: Request, res: Response) => {
  const agents = orchestrator.getAllAgents();
  const agentsList = Array.from(agents.entries()).map(([name, agent]) => ({
    name,
    role: agent.getConfig().role,
    capabilities: agent.getConfig().capabilities,
    status: agent.getStatus(),
  }));

  res.json({
    agents: agentsList,
    count: agentsList.length,
  });
});

app.get('/api/agents/:agentName/status', (req: Request, res: Response) => {
  const { agentName } = req.params;
  const agent = orchestrator.getAgent(agentName);

  if (!agent) {
    return res.status(404).json({
      error: 'Agent not found',
      agentName,
    });
  }

  res.json({
    name: agentName,
    status: agent.getStatus(),
    config: agent.getConfig(),
  });
});

app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal server error',
    message: err.message,
  });
});

app.use((req: Request, res: Response) => {
  res.status(404).json({
    error: 'Not found',
    path: req.path,
  });
});

app.listen(PORT, () => {
  console.log(`\n=================================`);
  console.log(`Agent API Server`);
  console.log(`=================================`);
  console.log(`Server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`\nAvailable endpoints:`);
  console.log(`  POST /api/chat - Process natural language requests`);
  console.log(`  POST /api/returns - Process order returns`);
  console.log(`  POST /api/escalate - Escalate to human support`);
  console.log(`  GET  /api/agents - List all agents`);
  console.log(`  GET  /api/agents/:name/status - Get agent status`);
  console.log(`=================================\n`);
});

export default app;
