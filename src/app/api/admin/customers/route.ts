import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { computeCarry } from "@/lib/arrears";

// GET members inside a specific ChitGroup along with their payments and won auctions (lifts)
export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const groupId = searchParams.get("groupId");

    if (!groupId) {
      const adminGroups = await prisma.chitGroup.findMany({
        where: { adminId: session.user.id },
        select: { id: true, name: true }
      });
      const adminGroupIds = adminGroups.map((g) => g.id);

      if (adminGroupIds.length === 0) {
        return NextResponse.json([]);
      }

      const allMemberships = await prisma.groupMember.findMany({
        where: { groupId: { in: adminGroupIds } },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              mobile: true,
              kycStatus: true,
              createdAt: true,
            }
          },
          group: {
            select: { id: true, name: true }
          }
        },
        orderBy: { joinedAt: 'desc' }
      });

      const allPayments = await prisma.payment.findMany({
        where: { groupId: { in: adminGroupIds } },
        select: {
          id: true,
          userId: true,
          groupId: true,
          membershipId: true,
          month: true,
          amount: true,
          paidAmount: true,
          status: true,
        }
      });

      const byUser = new Map<string, any>();
      for (const m of allMemberships) {
        if (!m.user) continue;
        const cleanEmail = m.user.email && !m.user.email.endsWith("@chitflow.com") ? m.user.email : null;
        const phone = m.user.mobile || m.user.phone || "";
        const memberPayments = allPayments.filter(
          (p) => p.groupId === m.groupId && (p.membershipId === m.id || (!p.membershipId && p.userId === m.userId))
        );
        const ticketPaid = memberPayments.reduce((sum, p) => {
          if (p.paidAmount !== null && p.paidAmount !== undefined) return sum + (Number(p.paidAmount) || 0);
          return sum + (p.status === "PAID" ? (Number(p.amount) || 0) : 0);
        }, 0);
        const { totalArrears: ticketArrears } = computeCarry(memberPayments);

        const existing = byUser.get(m.userId);
        const groupIdItem = m.group?.id;
        const groupName = m.group?.name;

        if (!existing) {
          byUser.set(m.userId, {
            id: m.user.id,
            name: m.user.name,
            mobile: phone,
            phone,
            email: cleanEmail,
            kycStatus: m.user.kycStatus || "pending",
            createdAt: m.user.createdAt,
            totalPaid: ticketPaid,
            totalArrears: ticketArrears,
            _count: { memberships: 1 },
            groups: groupIdItem && groupName ? [{ id: groupIdItem, name: groupName, chits: 1 }] : [],
            groupNames: groupName ? [groupName] : []
          });
        } else {
          existing._count.memberships += 1;
          existing.totalPaid += ticketPaid;
          existing.totalArrears += ticketArrears;
          if (groupIdItem && groupName) {
            const gEntry = existing.groups.find((g: any) => g.id === groupIdItem);
            if (gEntry) gEntry.chits += 1;
            else existing.groups.push({ id: groupIdItem, name: groupName, chits: 1 });
            if (!existing.groupNames.includes(groupName)) {
              existing.groupNames.push(groupName);
            }
          }
        }
      }

      return NextResponse.json(Array.from(byUser.values()));
    }

    // Find all memberships for this group
    const memberships = await prisma.groupMember.findMany({
      where: { groupId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            mobile: true,
            createdAt: true,
          }
        }
      },
      orderBy: { joinedAt: 'desc' }
    });

    // Fetch payments for this group
    const payments = await prisma.payment.findMany({
      where: { groupId }
    });

    // Fetch auctions (lifts) for this group
    const auctions = await prisma.auction.findMany({
      where: { groupId }
    });

    // Format response: each membership is a distinct chit ticket in the group
    const groupMembers = memberships.map(m => {
      const userPayments = payments
        .filter(p => p.membershipId === m.id || (!p.membershipId && p.userId === m.userId))
        .map(p => ({
          id: p.id,
          month: p.month,
          status: p.status,
          amount: p.amount,
          paidAmount: p.paidAmount ?? null,
          paymentMode: p.paymentMode ?? null,
          utrNumber: p.utrNumber ?? null,
          paymentNote: p.paymentNote ?? null,
          paidAt: p.paidAt ?? null,
        }));

      // Shortfall left after a month replaces the carried balance.
      // Adding it on top would count the previous balance twice.
      const { arrearsByMonth, totalArrears } = computeCarry(userPayments);

      // Find which months this member lifted the chit
      const liftedMonths = auctions
        .filter(a => a.winnerMembershipId === m.id || (!a.winnerMembershipId && a.winnerId === m.userId))
        .map(a => a.month);

      const lifts = auctions
        .filter(a => a.winnerMembershipId === m.id || (!a.winnerMembershipId && a.winnerId === m.userId))
        .map(a => ({
          month: a.month,
          prizeValue: a.prizeValue || 0,
          winningBid: a.winningBid || 0,
          dividend: a.dividend || 0
        }));

      return {
        ...m.user,
        name: m.customName || m.user.name,
        customName: m.customName,
        membershipId: m.id,
        payments: userPayments,
        arrearsByMonth,  // arrears carried INTO each month
        totalArrears,    // current outstanding arrears
        liftedMonths,
        lifts
      };
    });

    return NextResponse.json(groupMembers);
  } catch (error: any) {
    console.error("Admin customers fetch error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch customers" }, { status: 500 });
  }
}

// PATCH update payment status, custom due amount, chit lift winner, or custom member name
export async function PATCH(req: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      userId,
      groupId,
      month,
      status,
      amount,
      paidAmount,
      paymentMode,
      utrNumber,
      paymentNote,
      paidAt,
      winnerId,
      name,
      phone,
      membershipId,
      chitCount,
      payments,
      prizeValue,
      winningBid,
      dividend,
    } = body;

    // CASE 3: Updating membership customName (edit name), User phone, and adding extra chits
    if (name !== undefined || phone !== undefined || chitCount !== undefined) {
      if (!membershipId && (!userId || !groupId)) {
        return NextResponse.json({ error: "Missing membershipId or userId/groupId" }, { status: 400 });
      }

      let membership;
      const targetUserId = userId || (membershipId ? (await prisma.groupMember.findUnique({ where: { id: membershipId } }))?.userId : null);
      const targetGroupId = groupId || (membershipId ? (await prisma.groupMember.findUnique({ where: { id: membershipId } }))?.groupId : null);

      // Update customName on GroupMember if name is provided
      if (name !== undefined && membershipId) {
        membership = await prisma.groupMember.update({
          where: { id: membershipId },
          data: { customName: name.trim() || null }
        });
      }

      // Update both phone and mobile on User so Member Directory & login stay in sync
      if (phone !== undefined && targetUserId) {
        const cleanPhone = phone.trim() || null;
        await prisma.user.update({
          where: { id: targetUserId },
          data: { phone: cleanPhone, mobile: cleanPhone }
        });
      }

      // Handle Chit Count Increase
      if (chitCount !== undefined && targetUserId && targetGroupId) {
        const existingCount = await prisma.groupMember.count({
          where: { userId: targetUserId, groupId: targetGroupId }
        });

        if (chitCount > existingCount) {
          const user = await prisma.user.findUnique({ where: { id: targetUserId } });
          const diff = chitCount - existingCount;

          // Check group limit
          const group = await prisma.chitGroup.findUnique({ where: { id: targetGroupId } });
          const totalGroupMembers = await prisma.groupMember.count({ where: { groupId: targetGroupId } });

          if (group && (totalGroupMembers + diff > (group.membersLimit || group.duration || 20))) {
            return NextResponse.json({ error: `Cannot add more chits. Group limit of ${group.membersLimit} reached.` }, { status: 400 });
          }

          for (let i = 0; i < diff; i++) {
            const ticketNum = existingCount + i + 1;
            await prisma.groupMember.create({
              data: {
                userId: targetUserId,
                groupId: targetGroupId,
                status: "ACTIVE",
                customName: `${user?.name} (Chit #${ticketNum})`,
              }
            });
          }
        }
      }

      return NextResponse.json({ message: "Member details updated successfully!", membership });
    }

    if (!groupId || month === undefined) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // CASE 4: Batch updating payments (for applying dividend to all non-winners)
    if (payments !== undefined && Array.isArray(payments)) {
      const targetMonth = Number(month);
      const results = [];
      for (const p of payments) {
        const { userId: paymentUserId, amount: paymentAmount, status: paymentStatus, membershipId: paymentMembershipId, paidAmount: paymentPaidAmount } = p;
        const existingPayment = await prisma.payment.findFirst({
          where: {
            membershipId: paymentMembershipId || undefined,
            userId: !paymentMembershipId ? paymentUserId : undefined,
            groupId,
            month: targetMonth
          }
        });
        let payment;
        if (existingPayment) {
          payment = await prisma.payment.update({
            where: { id: existingPayment.id },
            data: {
              amount: Number(paymentAmount),
              status: (paymentStatus || existingPayment.status) as any,
              ...(paymentPaidAmount !== undefined ? { paidAmount: paymentPaidAmount === null ? null : Number(paymentPaidAmount) } : {})
            }
          });
        } else {
          payment = await prisma.payment.create({
            data: {
              userId: paymentUserId,
              groupId,
              membershipId: paymentMembershipId || null,
              month: targetMonth,
              amount: Number(paymentAmount),
              status: (paymentStatus || 'PENDING') as any,
              ...(paymentPaidAmount !== undefined ? { paidAmount: paymentPaidAmount === null ? null : Number(paymentPaidAmount) } : {})
            }
          });
        }
        results.push(payment);
      }
      return NextResponse.json({ message: "Batch payments updated successfully!", results });
    }

    // CASE 1: Updating the Chit Lift winner for the month
    if (winnerId !== undefined) {
      const targetMonth = Number(month);

      const existingAuction = await prisma.auction.findFirst({
        where: {
          groupId,
          month: targetMonth
        }
      });

      let auction;
      const winnerVal = winnerId === "none" || !winnerId ? null : winnerId;
      let winnerUserId: string | null = null;
      let winnerMemId: string | null = null;

      if (winnerVal) {
        // Try looking up by GroupMember ID first
        const member = await prisma.groupMember.findUnique({
          where: { id: winnerVal }
        });
        if (member) {
          winnerUserId = member.userId;
          winnerMemId = member.id;
        } else {
          // Fallback if it's a legacy user ID
          winnerUserId = winnerVal;
        }
      }

      if (winnerMemId) {
        const alreadyWon = await prisma.auction.findFirst({
          where: {
            groupId,
            winnerMembershipId: winnerMemId,
            status: "CLOSED",
            month: { not: targetMonth }
          }
        });

        if (alreadyWon) {
          return NextResponse.json({ error: "This specific chit ticket has already won/lifted the chit in another month!" }, { status: 400 });
        }
      } else if (winnerUserId) {
        const alreadyWon = await prisma.auction.findFirst({
          where: {
            groupId,
            winnerId: winnerUserId,
            status: "CLOSED",
            month: { not: targetMonth }
          }
        });

        if (alreadyWon) {
          return NextResponse.json({ error: "This member has already won/lifted the chit in another month!" }, { status: 400 });
        }
      }

      const pVal = prizeValue !== undefined ? Number(prizeValue) : 0;
      const wBid = winningBid !== undefined ? Number(winningBid) : 0;
      const divVal = dividend !== undefined ? Number(dividend) : 0;

      if (existingAuction) {
        auction = await prisma.auction.update({
          where: { id: existingAuction.id },
          data: {
            status: winnerUserId ? "CLOSED" : existingAuction.status,
            winnerId: winnerUserId,
            winnerMembershipId: winnerMemId,
            prizeValue: winnerUserId ? pVal : 0,
            winningBid: winnerUserId ? wBid : 0,
            dividend: winnerUserId ? divVal : 0
          }
        });
      } else {
        auction = await prisma.auction.create({
          data: {
            groupId,
            month: targetMonth,
            winnerId: winnerUserId,
            winnerMembershipId: winnerMemId,
            prizeValue: winnerUserId ? pVal : 0,
            winningBid: winnerUserId ? wBid : 0,
            dividend: winnerUserId ? divVal : 0,
            status: "CLOSED"
          }
        });
      }

      if (winnerUserId && existingAuction?.winnerId !== winnerUserId && pVal > 0) {
        const grp = await prisma.chitGroup.findUnique({
          where: { id: groupId },
          select: { name: true }
        });
        await prisma.notification.create({
          data: {
            userId: winnerUserId,
            type: "success",
            title: `You Won Month ${targetMonth} Chit!`,
            message: `Your agent marked you as winner for Month ${targetMonth}${grp?.name ? ` in "${grp.name}"` : ""}. Lift amount ₹${Math.round(pVal).toLocaleString("en-IN")} will be paid to you.`,
          }
        });
      }
      return NextResponse.json({ message: "Chit lift winner updated successfully!", auction });
    }

    // CASE 2: Updating payment status/amount/paidAmount
    if (!userId || !status) {
      return NextResponse.json({ error: "Missing userId or status for payment update" }, { status: 400 });
    }

    const existingPayment = await prisma.payment.findFirst({
      where: {
        membershipId: membershipId || undefined,
        userId: !membershipId ? userId : undefined,
        groupId,
        month: Number(month)
      }
    });

    let payment;
    const paymentAmount = amount !== undefined ? Number(amount) : 5000;
    // paidAmount: null clears it, a number sets it, undefined = don't change
    const paidAmountValue = paidAmount === null ? null
      : paidAmount !== undefined ? Number(paidAmount)
        : undefined;

    const modeValue = paymentMode === null ? null
      : paymentMode !== undefined ? String(paymentMode).toUpperCase()
      : undefined;
    const utrValue = utrNumber === null ? null
      : utrNumber !== undefined ? String(utrNumber).trim()
      : undefined;
    const noteValue = paymentNote === null ? null
      : paymentNote !== undefined ? String(paymentNote).trim()
      : undefined;
    const paidAtValue = paidAt === null ? null
      : paidAt !== undefined ? new Date(paidAt)
      : (status === 'PAID' || (paidAmountValue !== undefined && paidAmountValue !== null && paidAmountValue > 0))
        ? new Date()
        : (status === 'PENDING' && paidAmountValue === null ? null : undefined);

    if (existingPayment) {
      payment = await prisma.payment.update({
        where: { id: existingPayment.id },
        data: {
          status: status as any,
          amount: paymentAmount,
          ...(paidAmountValue !== undefined ? { paidAmount: paidAmountValue } : {}),
          ...(modeValue !== undefined ? { paymentMode: modeValue } : {}),
          ...(utrValue !== undefined ? { utrNumber: utrValue } : {}),
          ...(noteValue !== undefined ? { paymentNote: noteValue } : {}),
          ...(paidAtValue !== undefined ? { paidAt: paidAtValue } : {}),
        }
      });
    } else {
      payment = await prisma.payment.create({
        data: {
          userId,
          groupId,
          membershipId: membershipId || null,
          month: Number(month),
          status: status as any,
          amount: paymentAmount,
          ...(paidAmountValue !== undefined ? { paidAmount: paidAmountValue } : {}),
          ...(modeValue !== undefined ? { paymentMode: modeValue } : {}),
          ...(utrValue !== undefined ? { utrNumber: utrValue } : {}),
          ...(noteValue !== undefined ? { paymentNote: noteValue } : {}),
          ...(paidAtValue !== undefined ? { paidAt: paidAtValue } : {}),
        }
      });
    }

    return NextResponse.json({ message: "Payment updated successfully!", payment });
  } catch (error: any) {
    console.error("Admin PATCH error:", error);
    return NextResponse.json({ error: error.message || "Failed to update record" }, { status: 500 });
  }
}

// DELETE a specific chit membership or all memberships of a user in a ChitGroup
export async function DELETE(req: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");
    const groupId = searchParams.get("groupId");
    const membershipId = searchParams.get("membershipId");
    const membershipIdsParam = searchParams.get("membershipIds");
    const all = searchParams.get("all") === "true";

    if (membershipIdsParam) {
      const membershipIds = membershipIdsParam.split(",");
      // Find all memberships
      const memberships = await prisma.groupMember.findMany({
        where: { id: { in: membershipIds } },
        select: { userId: true }
      });
      const uniqueUserIds = Array.from(new Set(memberships.map(m => m.userId)));

      // Clean up orphaned auctions (remove winner status)
      await prisma.auction.updateMany({
        where: { winnerMembershipId: { in: membershipIds } },
        data: { winnerMembershipId: null, winnerId: null }
      });

      // Delete the memberships
      await prisma.groupMember.deleteMany({
        where: { id: { in: membershipIds } }
      });

      // Cleanup users who have no other memberships
      for (const uId of uniqueUserIds) {
        const otherMemberships = await prisma.groupMember.findFirst({
          where: { userId: uId }
        });
        if (!otherMemberships) {
          await prisma.bid.deleteMany({ where: { userId: uId } });
          await prisma.payment.deleteMany({ where: { userId: uId } });
          await prisma.notification.deleteMany({ where: { userId: uId } });
          await prisma.user.deleteMany({ where: { id: uId, role: "MEMBER" } });
        }
      }

      return NextResponse.json({ message: "Selected members removed successfully!" });
    }

    if (all && groupId) {
      // Find all memberships in this group
      const memberships = await prisma.groupMember.findMany({
        where: { groupId },
        select: { userId: true }
      });
      const uniqueUserIds = Array.from(new Set(memberships.map(m => m.userId)));

      // Clean up orphaned auctions (remove winner status)
      await prisma.auction.updateMany({
        where: { groupId },
        data: { winnerMembershipId: null, winnerId: null }
      });

      // Delete all memberships in the group
      await prisma.groupMember.deleteMany({
        where: { groupId }
      });

      // Cleanup users who have no other memberships
      for (const uId of uniqueUserIds) {
        const otherMemberships = await prisma.groupMember.findFirst({
          where: { userId: uId }
        });
        if (!otherMemberships) {
          await prisma.bid.deleteMany({ where: { userId: uId } });
          await prisma.payment.deleteMany({ where: { userId: uId } });
          await prisma.notification.deleteMany({ where: { userId: uId } });
          await prisma.user.deleteMany({ where: { id: uId, role: "MEMBER" } });
        }
      }

      return NextResponse.json({ message: "All group members removed successfully!" });
    }

    if (membershipId) {
      const membership = await prisma.groupMember.findUnique({
        where: { id: membershipId },
        select: { userId: true }
      });

      // Clean up orphaned auctions (remove winner status)
      await prisma.auction.updateMany({
        where: { winnerMembershipId: membershipId },
        data: { winnerMembershipId: null, winnerId: null }
      });

      await prisma.groupMember.delete({
        where: { id: membershipId }
      });

      if (membership) {
        // Check if user has other memberships remaining
        const otherMemberships = await prisma.groupMember.findFirst({
          where: { userId: membership.userId }
        });
        // If no memberships left, delete the User and all associated data
        if (!otherMemberships) {
          await prisma.bid.deleteMany({ where: { userId: membership.userId } });
          await prisma.payment.deleteMany({ where: { userId: membership.userId } });
          await prisma.notification.deleteMany({ where: { userId: membership.userId } });
          await prisma.user.deleteMany({ where: { id: membership.userId, role: "MEMBER" } });
        }
      }

      return NextResponse.json({ message: "Chit membership removed successfully!" });
    }

    if (!userId || !groupId) {
      return NextResponse.json({ error: "User ID and Group ID are required" }, { status: 400 });
    }

    await prisma.groupMember.deleteMany({
      where: {
        userId,
        groupId
      }
    });

    // Check if user has other memberships remaining
    const otherMemberships = await prisma.groupMember.findFirst({
      where: { userId }
    });
    // If no memberships left, delete the User and all associated data
    if (!otherMemberships) {
      await prisma.bid.deleteMany({ where: { userId } });
      await prisma.payment.deleteMany({ where: { userId } });
      await prisma.notification.deleteMany({ where: { userId } });
      await prisma.user.deleteMany({ where: { id: userId, role: "MEMBER" } });
    }

    return NextResponse.json({ message: "Member removed from group successfully!" });
  } catch (error: any) {
    console.error("Admin group member deletion error:", error);
    return NextResponse.json({ error: error.message || "Failed to remove member from group" }, { status: 500 });
  }
}
