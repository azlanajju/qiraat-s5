import { handleDelete } from "@/lib/admin-delete";
import { NextRequest } from "next/server";

/** Deletes a registration with its videos and scores. Body: { pin } */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handleDelete(request, (await params).id, "student");
}
