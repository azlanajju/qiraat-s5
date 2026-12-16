import { handleDelete } from "@/lib/admin-delete";
import { NextRequest } from "next/server";

/** Deletes one video and its scores; the registration stays. Body: { pin } */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handleDelete(request, (await params).id, "submission");
}
