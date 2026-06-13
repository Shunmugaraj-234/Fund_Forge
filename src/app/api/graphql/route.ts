import { NextRequest, NextResponse } from 'next/server';
import { ApolloServer } from '@apollo/server';
import { schema } from '@/lib/graphql';
import { verifyAccessTokenFromSupabase } from '@/lib/authSupabase';

async function getContextValue(req: NextRequest) {
  const authHeader = req.headers.get('authorization') || '';
  let token = '';
  if (authHeader.startsWith('Bearer ')) {
    token = authHeader.substring(7);
  } else {
    const cookieHeader = req.headers.get('cookie') || '';
    const tokenCookie = cookieHeader.split(';').find(c => c.trim().startsWith('token='));
    if (tokenCookie) token = tokenCookie.split('=')[1];
  }
  const user = token ? await verifyAccessTokenFromSupabase(token) : null;
  return { user, token };
}

let server: ApolloServer | null = null;
let started = false;

async function getServer() {
  if (!server) {
    server = new ApolloServer({ schema, introspection: process.env.NODE_ENV !== 'production' });
  }
  if (!started) {
    await server.start();
    started = true;
  }
  return server;
}

export async function POST(req: NextRequest) {
  try {
    const apolloServer = await getServer();
    const contextValue = await getContextValue(req);
    const body = await req.json();
    const result = await apolloServer.executeOperation(
      {
        query: body.query,
        variables: body.variables,
        operationName: body.operationName,
      },
      { contextValue }
    );
    const httpResult = result.body.kind === 'single' ? result.body.singleResult : result.body;
    return NextResponse.json(httpResult);
  } catch (err: any) {
    console.error('GraphQL execution error:', err);
    return NextResponse.json({ errors: [{ message: err.message || 'GraphQL Server Error' }] }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({ status: 'active', api: 'FundForge GraphQL API' });
}
