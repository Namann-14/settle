import { NextResponse } from "next/server";
import { aiErrorResponse, aiFetch } from "@/lib/ai";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { messageIndex, originalText } = await request.json() as { messageIndex: number; originalText: string };
  if (!Number.isInteger(messageIndex) || messageIndex < 0 || typeof originalText !== "string") {
    return NextResponse.json({ message: "Invalid message" }, { status: 400 });
  }
  try {
    const response = await aiFetch(`/chat/threads/${encodeURIComponent(id)}/branch`, {
      method: "POST", body: JSON.stringify({ message_index: messageIndex, original_text: originalText }),
    });
    return NextResponse.json(await response.json());
  } catch (error) {
    return aiErrorResponse(error);
  }
}
