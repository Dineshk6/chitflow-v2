import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { groupId, month, prizeValue } = await req.json();
    const targetMonth = Number(month);

    if (!groupId || !targetMonth || Number.isNaN(targetMonth) || !prizeValue) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const group = await prisma.chitGroup.findUnique({ where: { id: groupId } });
    if (!group || group.adminId !== session.user.id) {
      return NextResponse.json({ error: "Group not found" }, { status: 404 });
    }

    // Check if an active or already-won auction exists for this month
    const existing = await prisma.auction.findFirst({
      where: { groupId, month: targetMonth }
    });

    if (existing && (existing.winnerId || existing.status === "OPEN" || existing.status === "UPCOMING")) {
      return NextResponse.json({ error: `Auction for month ${targetMonth} already exists` }, { status: 400 });
    }

    const auction = existing
      ? await prisma.auction.update({
          where: { id: existing.id },
          data: {
            prizeValue: parseFloat(prizeValue),
            status: "UPCOMING",
          }
        })
      : await prisma.auction.create({
          data: {
            groupId,
            month: targetMonth,
            prizeValue: parseFloat(prizeValue),
            status: "UPCOMING",
          }
        });

    // 3. Notify all active members once per user
    const members = await prisma.groupMember.findMany({
      where: { groupId, status: "ACTIVE" },
      select: { userId: true }
    });
    const uniqueMemberIds = Array.from(new Set(members.map((m) => m.userId)));

    if (uniqueMemberIds.length > 0) {
      await prisma.notification.createMany({
        data: uniqueMemberIds.map((userId) => ({
          userId,
          title: "Auction Scheduled",
          message: `A new auction for Month ${targetMonth} has been scheduled for "${group.name}".`,
          type: "auction"
        }))
      });
    }

    return NextResponse.json({ message: "Auction scheduled successfully!", auction });
  } catch (error: unknown) {
    console.error("Schedule auction error:", error);
    return NextResponse.json({ error: "Failed to schedule auction" }, { status: 500 });
  }
}
