import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    if (!file) {
      return NextResponse.json({ message: 'No file uploaded' }, { status: 400 });
    }
    const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    if (!allowed.includes(file.type)) {
      return NextResponse.json({ message: 'Unsupported file type' }, { status: 400 });
    }
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const hash = Buffer.from(buffer).toString('base64url').slice(0, 32);
    const ext = file.name.split('.').pop();
    const filename = `upload_${hash}.${ext}`;
    const url = `https://fundforge.s3.amazonaws.com/uploads/${filename}`;
    return NextResponse.json({ url, filename, size: file.size, type: file.type });
  } catch (err: any) {
    return NextResponse.json({ message: err.message || 'Upload failed' }, { status: 500 });
  }
}
