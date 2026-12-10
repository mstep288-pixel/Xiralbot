import { NextRequest, NextResponse } from 'next/server';
import { executeMonidTool } from '@/lib/agent-orchestrator';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = body?.action;
    const monidApiKey = process.env.MONID_API_KEY?.trim();

    if (action === 'discover') {
      const query = typeof body?.query === 'string' ? body.query : '';
      const limit = typeof body?.limit === 'number' ? body.limit : 6;
      const res = await executeMonidTool('monid_discover', { query, limit }, monidApiKey);
      return NextResponse.json(res.step);
    }

    if (action === 'inspect') {
      const provider = typeof body?.provider === 'string' ? body.provider : '';
      const endpoint = typeof body?.endpoint === 'string' ? body.endpoint : '';
      if (!provider || !endpoint) {
        return NextResponse.json({ error: 'provider and endpoint are required' }, { status: 400 });
      }
      const res = await executeMonidTool('monid_inspect', { provider, endpoint }, monidApiKey);
      return NextResponse.json(res.step);
    }

    if (action === 'run') {
      const provider = typeof body?.provider === 'string' ? body.provider : '';
      const endpoint = typeof body?.endpoint === 'string' ? body.endpoint : '';
      const input =
        body?.input && typeof body.input === 'object' && !Array.isArray(body.input)
          ? body.input
          : {};
      if (!provider || !endpoint) {
        return NextResponse.json({ error: 'provider and endpoint are required' }, { status: 400 });
      }
      const res = await executeMonidTool('monid_run', { provider, endpoint, input }, monidApiKey);
      return NextResponse.json(res.step);
    }

    return NextResponse.json({ error: 'Invalid Monid action.' }, { status: 400 });
  } catch {
    return NextResponse.json({ error: 'Monid proxy error.' }, { status: 500 });
  }
}
