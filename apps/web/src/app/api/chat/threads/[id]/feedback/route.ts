import { z } from "zod";
import { aiErrorResponse, aiFetchJson } from "@/lib/ai";

const feedback = z.object({
  checkpoint_id: z.string().min(1).max(200),
  rating: z.enum(["positive", "negative"]),
  reasons: z.array(z.enum(["Not factual", "Didn't follow instructions", "Too long", "Unsafe"])).max(4),
  comment: z.string().max(2000),
}).strict();

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  try {
    return Response.json(await aiFetchJson(`/chat/threads/${encodeURIComponent(id)}/feedback`));
  } catch (error) {
    return aiErrorResponse(error);
  }
}

export async function PUT(request: Request, { params }: Context) {
  const { id } = await params;
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ message: "Invalid feedback" }, { status: 400 }); }
  const parsed = feedback.safeParse(body);
  if (!parsed.success) return Response.json({ message: "Invalid feedback" }, { status: 400 });
  try {
    return Response.json(await aiFetchJson(`/chat/threads/${encodeURIComponent(id)}/feedback`, {
      method: "PUT", body: JSON.stringify(parsed.data),
    }));
  } catch (error) {
    return aiErrorResponse(error);
  }
}
