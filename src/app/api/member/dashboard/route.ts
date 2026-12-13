import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const memberId = searchParams.get('memberId');

    if (!memberId) {
      return NextResponse.json({ error: 'memberId is required' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { id: memberId } });

    // Get all groups this member belongs to, with payments
    const memberships = await prisma.groupMember.findMany({
      where: { userId: memberId } as any,
      include: {
        group: {
          select: {
            id: true,
            name: true,
            totalAmount: true,
            monthlyContribution: true,
            liftedContribution: true,
            duration: true,
            membersLimit: true,
            status: true,
            currentMonth: true,
            dueDay: true,
            admin: { select: { name: true, phone: true, mobile: true, upiId: true } },
            _count: { select: { members: true } }
          }
        }
      }
    } as any);

    // If user is an ADMIN (agent), also include groups they created as admin
    if (user && user.role === 'ADMIN') {
      const adminGroups = await prisma.chitGroup.findMany({
        where: { adminId: memberId },
        select: {
          id: true,
          name: true,
          totalAmount: true,
          monthlyContribution: true,
          liftedContribution: true,
          duration: true,
          membersLimit: true,
          status: true,
          currentMonth: true,
          dueDay: true,
          admin: { select: { name: true, phone: true, mobile: true, upiId: true } },
          _count: { select: { members: true } }
        }
      });

      const existingGroupIds = new Set(memberships.map((m: any) => m.groupId));
      for (const ag of adminGroups) {
        if (!existingGroupIds.has(ag.id)) {
          memberships.push({
            id: `admin-${ag.id}`,
            userId: memberId,
            groupId: ag.id,
            status: 'ACTIVE',
            group: ag
          } as any);
        }
      }
    }

    // Get payments for each group
    const groupData = await Promise.all(
      memberships.map(async (membership: any) => {
        const payments = await prisma.payment.findMany({
          where: {
            groupId: membership.groupId,
            OR: [
              { membershipId: membership.id },
              { membershipId: null, userId: memberId }
            ]
          } as any,
          orderBy: { month: 'asc' } as any
        });

        // Get auctions (wins + open auction for member requests)
        const auctions = await prisma.auction.findMany({
          where: { groupId: membership.groupId },
          include: {
            bids: {
              where: { userId: memberId },
              select: { amount: true, createdAt: true },
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
            _count: { select: { bids: true } }
          }
        });

        const openRaw = auctions.find((a) => a.status === 'OPEN');
        const openAuction = openRaw
          ? {
              id: openRaw.id,
              month: openRaw.month,
              prizeValue: openRaw.prizeValue,
              bidsCount: openRaw._count?.bids || 0,
              myRequestSent: (openRaw.bids?.length ?? 0) > 0,
              myBid: openRaw.bids?.[0]?.amount ?? null,
            }
          : null;

        const closedOrWinnerAuctions = auctions.filter((a: any) => a.winnerId);

        const myWins = closedOrWinnerAuctions
          .filter((a: any) => a.winnerMembershipId === membership.id || (!a.winnerMembershipId && a.winnerId === memberId))
          .map((a: any) => a.month);

        const winnerIds = [...new Set(closedOrWinnerAuctions.map((a: any) => a.winnerId).filter(Boolean))];
        const winnerUsers = winnerIds.length
          ? await prisma.user.findMany({
              where: { id: { in: winnerIds as string[] } },
              select: { id: true, name: true },
            })
          : [];
        const winnerName = new Map(winnerUsers.map((u) => [u.id, u.name]));
        const lifts = closedOrWinnerAuctions
          .map((a: any) => ({
            month: a.month,
            name: winnerName.get(a.winnerId) || 'Member',
            mine: myWins.includes(a.month),
            prizeValue: Number(a.prizeValue) || 0,
            payoutStatus: a.payoutStatus || 'PENDING',
            payoutMode: a.payoutMode || null,
            payoutDate: a.payoutDate || null,
          }))
          .sort((a: { month: number }, b: { month: number }) => a.month - b.month);

        const paidPayments = payments.filter((p: { status: string }) => p.status === 'PAID');
        const paidCount = new Set(paidPayments.map((p: { month: number }) => p.month)).size;
        const totalPaid = payments.reduce((sum: number, p: { status: string; amount?: number; paidAmount?: number | null }) => {
          if (p.paidAmount != null) return sum + p.paidAmount;
          return sum + (p.status === 'PAID' ? (p.amount || 0) : 0);
        }, 0);
        const duration = membership.group?.duration ?? 0;
        const admin = membership.group?.admin;
        const { admin: _admin, ...group } = membership.group || {};

        return {
          membershipId: membership.id,
          ticketName: membership.customName || null,
          group,
          agent: admin
            ? {
                name: admin.name,
                phone: admin.phone || admin.mobile || null,
                upiId: admin.upiId || null,
              }
            : null,
          payments,
          openAuction,
          myWins,
          lifts,
          paidCount,
          totalPaid,
          pendingMonths: Math.max(0, duration - paidCount),
        };
      })
    );

    return NextResponse.json(groupData);
  } catch (error) {
    console.error('Member dashboard error:', error);
    return NextResponse.json({ error: 'Failed to load member data' }, { status: 500 });
  }
}
