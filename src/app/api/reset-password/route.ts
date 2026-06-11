import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email } = body;
    if (!email) {
      return NextResponse.json({ message: 'Email is required' }, { status: 400 });
    }
    // In production, send email with reset link. Here we return success.
    return NextResponse.json({ message: 'If an account exists, a reset email has been sent.' });
  } catch (err: any) {
    return NextResponse.json({ message: err.message }, { status: 500 });
  }
}
