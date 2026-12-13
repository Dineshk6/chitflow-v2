import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  try {
    const { memberId, auctionId, membershipId, amount = 0 } = await req.json();

    if (!memberId || !auctionId) {
      return NextResponse.json(
        { error: "Member ID and Auction ID are required" },
        { status: 400 }
      );
    }

    const auction = await prisma.auction.findUnique({
      where: { id: auctionId },
      include: {
        group: { select: { id: true, name: true, adminId: true, totalAmount: true } },
      },
    });

    if (!auction || auction.status !== "OPEN") {
      return NextResponse.json({ error: "Auction is not currently open" }, { status: 400 });
    }

    const membership = await prisma.groupMember.findFirst({
      where:
        membershipId && !String(membershipId).startsWith("admin-")
          ? { id: String(membershipId), userId: memberId, groupId: auction.groupId }
          : { userId: memberId, groupId: auction.groupId },
      include: { user: { select: { name: true } } },
    });

    if (!membership) {
      return NextResponse.json({ error: "You are not a member of this group" }, { status: 403 });
    }

    const existingBid = await prisma.bid.findFirst({
      where: { auctionId, userId: memberId },
      orderBy: { createdAt: "desc" },
    });

    if (existingBid) {
      return NextResponse.json(
        {
          message: "Agent already notified for this month!",
          bid: existingBid,
          alreadyRequested: true,
        },
        { status: 200 }
      );
    }

    const numericBid = Number(amount) || 0;
    const maxAllowed = auction.group.totalAmount * 0.5;
    if (numericBid < 0 || numericBid > maxAllowed) {
      return NextResponse.json(
        { error: `Invalid amount` },
        { status: 400 }
      );
    }

    const bid = await prisma.bid.create({
      data: {
        auctionId,
        userId: memberId,
        amount: numericBid,
      },
    });

    const displayName = membership.customName || membership.user?.name || "Member";
    const liftFormatted = Math.round(auction.prizeValue || 0).toLocaleString("en-IN");
    await prisma.notification.create({
      data: {
        userId: auction.group.adminId,
        type: "auction",
        title: "Chit Lift Request",
        message: `${displayName} wants to lift Month ${auction.month} in ${auction.group.name}${auction.prizeValue > 0 ? ` (Lift amount: ₹${liftFormatted})` : ""}.`,
      },
    });

    return NextResponse.json(
      {
        message: "Notified your agent! Waiting for approval.",
        bid,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Member bid error:", error);
    return NextResponse.json({ error: "Failed to notify agent" }, { status: 500 });
  }
}

