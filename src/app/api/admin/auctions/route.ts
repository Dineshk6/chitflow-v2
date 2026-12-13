import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { computeCarry } from "@/lib/arrears";

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const includeOpen = searchParams.get("includeOpen") === "true";

    const adminGroups = await prisma.chitGroup.findMany({
      where: { adminId: session.user.id } as any,
      select: { id: true }
    });
    const adminGroupIds = adminGroups.map((g: any) => g.id);

    const auctions = await prisma.auction.findMany({
      where: includeOpen
        ? { groupId: { in: adminGroupIds } }
        : {
            groupId: { in: adminGroupIds },
            winnerId: { not: null }
          },
      include: {
        winner: { select: { id: true, name: true, phone: true } },
        winnerMembership: { select: { customName: true } },
        group: { select: { id: true, name: true, totalAmount: true } },
        bids: {
          include: {
            user: { select: { id: true, name: true, phone: true } }
          },
          orderBy: { createdAt: 'asc' }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    return NextResponse.json(auctions);
  } catch (error) {
    console.error("Auctions fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch winners" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { auctionId, status, winnerId, prizeValue, payoutStatus, payoutMode, payoutDate, payoutNote } = await req.json();

    // Update payout disbursal tracking on an existing winner auction
    if (payoutStatus !== undefined) {
      const existing = await prisma.auction.findUnique({
        where: { id: auctionId },
        include: { group: { select: { adminId: true, name: true } } }
      });
      if (!existing || existing.group.adminId !== session.user.id) {
        return NextResponse.json({ error: "Auction not found" }, { status: 404 });
      }
      const nextStatus = payoutStatus === "DISBURSED" ? "DISBURSED" : "PENDING";
      const modeUsed = nextStatus === "DISBURSED" ? (payoutMode || "BANK") : null;
      const updated = await prisma.auction.update({
        where: { id: auctionId },
        data: {
          payoutStatus: nextStatus,
          payoutMode: modeUsed,
          payoutDate: nextStatus === "DISBURSED" ? (payoutDate ? new Date(payoutDate) : new Date()) : null,
          payoutNote: payoutNote !== undefined ? (payoutNote ? String(payoutNote).trim() : null) : existing.payoutNote,
        }
      });

      if (nextStatus === "DISBURSED" && existing.winnerId) {
        await prisma.notification.create({
          data: {
            userId: existing.winnerId,
            type: "success",
            title: "Lift Payout Disbursed",
            message: `₹${Math.round(existing.prizeValue || 0).toLocaleString("en-IN")} for Month ${existing.month} in "${existing.group.name}" has been disbursed (${modeUsed}).`,
          }
        });
      }

      return NextResponse.json({ message: `Payout marked ${nextStatus.toLowerCase()}`, auction: updated });
    }

    if (status === "CANCELLED") {
      const existingAuction = await prisma.auction.findUnique({
        where: { id: auctionId },
        include: { group: { select: { adminId: true } } }
      });
      if (!existingAuction || existingAuction.group.adminId !== session.user.id) {
        return NextResponse.json({ error: "Auction not found" }, { status: 404 });
      }
      const cancelled = await prisma.auction.update({
        where: { id: auctionId },
        data: { status: "CANCELLED" }
      });
      return NextResponse.json({ message: "Auction cancelled", auction: cancelled });
    }

    if (status === "CLOSED") {
      const auction = await prisma.auction.findUnique({
        where: { id: auctionId },
        include: { group: { include: { members: true } } }
      });

      if (!auction || auction.group.adminId !== session.user.id) {
        return NextResponse.json({ error: "Auction not found" }, { status: 404 });
      }

      let winnerUser: { id: string; name: string } | null = null;
      let resolvedMembershipId: string | null = null;
      let winningBidAmount = 0;

      if (winnerId) {
        const mem = await prisma.groupMember.findUnique({
          where: { id: winnerId },
          include: { user: { select: { id: true, name: true } } }
        });
        if (mem && mem.groupId === auction.groupId) {
          winnerUser = mem.user;
          resolvedMembershipId = mem.id;
        } else {
          const usr = await prisma.user.findUnique({
            where: { id: winnerId },
            select: { id: true, name: true }
          });
          if (usr) {
            winnerUser = usr;
          }
        }
      } else {
        const firstRequest = await prisma.bid.findFirst({
          where: { auctionId },
          orderBy: [{ amount: 'desc' }, { createdAt: 'asc' }],
          include: { user: { select: { id: true, name: true } } }
        });
        if (firstRequest) {
          winnerUser = firstRequest.user;
          winningBidAmount = firstRequest.amount;
        }
      }

      if (!winnerUser) {
        return NextResponse.json({ error: "Select a member to accept as winner" }, { status: 400 });
      }

      // Previous closed auctions (excluding this month)
      const previousAuctions = await prisma.auction.findMany({
        where: {
          groupId: auction.groupId,
          status: "CLOSED",
          winnerId: { not: null },
          month: { not: auction.month }
        },
        select: {
          winnerId: true,
          winnerMembershipId: true,
          month: true,
        }
      });

      const wonMembershipIds = new Set(
        previousAuctions.map((a) => a.winnerMembershipId).filter(Boolean) as string[]
      );

      // Pick an eligible membership for this user if not specified directly
      const winnerMembership = resolvedMembershipId
        ? auction.group.members.find((m) => m.id === resolvedMembershipId) || null
        : auction.group.members.find((m) => m.userId === winnerUser!.id && !wonMembershipIds.has(m.id)) ||
          auction.group.members.find((m) => m.userId === winnerUser!.id) ||
          null;

      const alreadyWon = winnerMembership
        ? previousAuctions.some(
            (a) =>
              a.winnerMembershipId === winnerMembership.id ||
              (!a.winnerMembershipId && a.winnerId === winnerUser!.id)
          )
        : previousAuctions.some((a) => a.winnerId === winnerUser!.id);

      if (alreadyWon) {
        return NextResponse.json({ error: `${winnerUser.name} has already won/lifted a chit in this group` }, { status: 400 });
      }

      const finalPrizeValue =
        prizeValue !== undefined && Number(prizeValue) > 0
          ? Number(prizeValue)
          : Number(auction.prizeValue) || 0;

      const priorWinnerMembershipIds = new Set(
        previousAuctions
          .filter((a) => a.month < auction.month && a.winnerMembershipId)
          .map((a) => a.winnerMembershipId as string)
      );
      const priorWinnerUserIds = new Set(
        previousAuctions
          .filter((a) => a.month < auction.month && !a.winnerMembershipId && a.winnerId)
          .map((a) => a.winnerId as string)
      );

      const amountToPayRegular = auction.group.monthlyContribution;
      const calcType = (auction.group as any).calculationType || 'VARIATION_1';
      const manualRows = Array.isArray((auction.group as any).manualSchedule)
        ? (auction.group as any).manualSchedule
        : null;
      const monthEntry = manualRows?.find((r: any) => Number(r.month) === auction.month);
      const monthRegular = monthEntry
        ? Number(monthEntry.regularPay) || amountToPayRegular
        : amountToPayRegular;
      const monthLifted = monthEntry
        ? Number(monthEntry.liftedPay) || monthRegular
        : (auction.group.liftedContribution || amountToPayRegular);

      const [existingMonthPayments, priorPayments] = await Promise.all([
        prisma.payment.findMany({
          where: { groupId: auction.groupId, month: auction.month },
          select: { id: true, membershipId: true, userId: true }
        }),
        prisma.payment.findMany({
          where: { groupId: auction.groupId, month: { lt: auction.month } },
          select: { membershipId: true, userId: true, month: true, amount: true, paidAmount: true }
        })
      ]);

      const paymentOperations = auction.group.members
        .filter((member) => !existingMonthPayments.some(
          (p) => p.membershipId === member.id || (!p.membershipId && p.userId === member.userId)
        ))
        .map(member => {
          const hasWonBefore =
            priorWinnerMembershipIds.has(member.id) || priorWinnerUserIds.has(member.userId);

          let baseAmount = monthRegular;
          if (calcType === 'VARIATION_1' || calcType === 'MANUAL') {
            if (hasWonBefore) {
              baseAmount = monthLifted;
            }
          } else {
            baseAmount = amountToPayRegular;
          }

          const memberPriorPayments = priorPayments.filter(
            (p) => p.membershipId === member.id || (!p.membershipId && p.userId === member.userId)
          );
          const { totalArrears } = computeCarry(memberPriorPayments);

          return prisma.payment.create({
            data: {
              userId: member.userId,
              membershipId: member.id,
              groupId: auction.groupId,
              amount: baseAmount + totalArrears,
              month: auction.month,
              status: "PENDING"
            }
          });
        });

      const shouldAdvanceMonth =
        auction.group.currentMonth === auction.month &&
        auction.group.currentMonth < auction.group.duration;

      const txOps: any[] = [
        prisma.auction.update({
          where: { id: auctionId },
          data: {
            status: "CLOSED",
            winnerId: winnerUser.id,
            winnerMembershipId: winnerMembership?.id || null,
            prizeValue: finalPrizeValue,
            payoutStatus: "PENDING",
            winningBid: winningBidAmount,
            dividend: 0,
          }
        }),
        ...paymentOperations,
      ];

      if (shouldAdvanceMonth) {
        txOps.push(
          prisma.chitGroup.update({
            where: { id: auction.groupId },
            data: { currentMonth: { increment: 1 } }
          })
        );
      }

      await prisma.$transaction(txOps);

      const formattedPrize = Math.round(finalPrizeValue).toLocaleString("en-IN");
      await prisma.notification.create({
        data: {
          userId: winnerUser.id,
          type: "success",
          title: `You Won Month ${auction.month} Chit!`,
          message: `Your agent accepted your request for Month ${auction.month} in "${auction.group.name}". Lift amount ₹${formattedPrize} will be paid to you.`,
        }
      });

      return NextResponse.json({
        message: `${winnerUser.name} accepted as Month ${auction.month} winner (₹${formattedPrize})!`,
        winner: winnerUser.name,
        prizeValue: finalPrizeValue,
      });
    }

    const existingAuction = await prisma.auction.findUnique({
      where: { id: auctionId },
      include: { group: { select: { id: true, name: true, adminId: true } } }
    });
    if (!existingAuction || existingAuction.group.adminId !== session.user.id) {
      return NextResponse.json({ error: "Auction not found" }, { status: 404 });
    }

    const updatedPrizeValue =
      prizeValue !== undefined && Number(prizeValue) > 0
        ? Number(prizeValue)
        : existingAuction.prizeValue;

    const updatedAuction = await prisma.auction.update({
      where: { id: auctionId },
      data: {
        status,
        ...(updatedPrizeValue > 0 ? { prizeValue: updatedPrizeValue } : {}),
      }
    });

    if (status === "OPEN" && existingAuction.status !== "OPEN") {
      const members = await prisma.groupMember.findMany({
        where: { groupId: existingAuction.groupId, status: "ACTIVE" },
        select: { userId: true }
      });
      const uniqueMemberIds = Array.from(new Set(members.map((m) => m.userId)));
      if (uniqueMemberIds.length > 0) {
        const formattedLift = Math.round(updatedPrizeValue || 0).toLocaleString("en-IN");
        await prisma.notification.createMany({
          data: uniqueMemberIds.map((userId) => ({
            userId,
            title: `Month ${existingAuction.month} Auction is Open`,
            message: `Month ${existingAuction.month} auction for "${existingAuction.group.name}" is now open${updatedPrizeValue > 0 ? ` (Lift amount: ₹${formattedLift})` : ""}. If you want to lift this month, tap Notify Agent in your passbook.`,
            type: "auction",
          }))
        });
      }
    }

    return NextResponse.json(updatedAuction);
  } catch (error) {
    console.error("Auction management error:", error);
    return NextResponse.json({ error: "Failed to update auction" }, { status: 500 });
  }
}
