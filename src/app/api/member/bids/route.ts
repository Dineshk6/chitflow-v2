import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  try {
    const { memberId, auctionId, amount } = await req.json();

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
      where: { userId: memberId, groupId: auction.groupId },
      include: { user: { select: { name: true } } },
    });

    if (!membership) {
      return NextResponse.json({ error: "You are not a member of this group" }, { status: 403 });
    }

    const numericBid = Number(amount) || 0;
    const maxAllowed = auction.group.totalAmount * 0.5;
    if (numericBid < 0 || numericBid > maxAllowed) {
      return NextResponse.json(
        { error: `Bid must be between ₹0 and ₹${Math.round(maxAllowed).toLocaleString("en-IN")}` },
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

    if (numericBid > (auction.winningBid || 0)) {
      await prisma.auction.update({
        where: { id: auctionId },
        data: { winningBid: numericBid },
      });
    }

    const displayName = membership.customName || membership.user?.name || "Member";
    await prisma.notification.create({
      data: {
        userId: auction.group.adminId,
        type: "auction",
        title: "New Auction Bid / Lift Request",
        message:
          numericBid > 0
            ? `${displayName} placed a bid of ₹${numericBid.toLocaleString("en-IN")} for Month ${auction.month} in ${auction.group.name}.`
            : `${displayName} requested to lift Month ${auction.month} chit in ${auction.group.name}.`,
      },
    });

    return NextResponse.json(
      {
        message: numericBid > 0 ? "Bid submitted successfully!" : "Lift request sent to your agent!",
        bid,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Member bid error:", error);
    return NextResponse.json({ error: "Failed to submit bid" }, { status: 500 });
  }
}

