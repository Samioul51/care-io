import { registerUser } from '@/lib/auth';

export async function POST(req) {
  try {
    const body = await req.json();
    const res = await registerUser(body);
    const status = res.success ? 201 : res.status || 400;
    return Response.json(res, { status });
  } catch (err) {
    console.error(err);
    return Response.json(
      { success: false, error: 'Server error' },
      { status: 500 }
    );
  }
}
