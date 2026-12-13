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

    const { groupId, month, prizeValue, openNow = true } = await req.json();
    const targetMonth = Number(month);
    const liftAmount = Number(prizeValue);

    if (!groupId || !targetMonth || Number.isNaN(targetMonth) || !liftAmount || Number.isNaN(liftAmount) || liftAmount <= 0) {
      return NextResponse.json({ error: "Valid group, month, and lift amount are required" }, { status: 400 });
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

    const nextStatus = openNow ? "OPEN" : "UPCOMING";

    const auction = existing
      ? await prisma.auction.update({
          where: { id: existing.id },
          data: {
            prizeValue: liftAmount,
            status: nextStatus,
          }
        })
      : await prisma.auction.create({
          data: {
            groupId,
            month: targetMonth,
            prizeValue: liftAmount,
            status: nextStatus,
          }
        });

    // Notify all active members once per user
    const members = await prisma.groupMember.findMany({
      where: { groupId, status: "ACTIVE" },
      select: { userId: true }
    });
    const uniqueMemberIds = Array.from(new Set(members.map((m) => m.userId)));

    if (uniqueMemberIds.length > 0) {
      const formattedLift = liftAmount.toLocaleString("en-IN");
      await prisma.notification.createMany({
        data: uniqueMemberIds.map((userId) => ({
          userId,
          title: openNow ? `Month ${targetMonth} Auction is Open` : `Month ${targetMonth} Auction Scheduled`,
          message: openNow
            ? `Month ${targetMonth} auction for "${group.name}" is now open (Lift amount: ₹${formattedLift}). If you want to lift this month, tap Notify Agent in your passbook.`
            : `A new auction for Month ${targetMonth} has been scheduled for "${group.name}" (Lift amount: ₹${formattedLift}).`,
          type: "auction"
        }))
      });
    }

    return NextResponse.json({
      message: openNow ? "Auction opened and members notified!" : "Auction scheduled successfully!",
      auction,
    });
  } catch (error: unknown) {
    console.error("Schedule auction error:", error);
    return NextResponse.json({ error: "Failed to schedule auction" }, { status: 500 });
  }
}
