import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const SUPER_AGENT_PHONE = '6305593326';

function normalizePhone10(value?: string | null): string {
  const digits = (value || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

async function verifySuperAgent() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.user.role !== 'ADMIN') {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, phone: true, mobile: true, role: true },
  });

  if (!user || user.role !== 'ADMIN') {
    return null;
  }

  const matches =
    normalizePhone10(user.phone) === SUPER_AGENT_PHONE ||
    normalizePhone10(user.mobile) === SUPER_AGENT_PHONE;

  return matches ? user : null;
}

async function clearLegacyScheduleDocs(groupId?: string) {
  try {
    if (groupId) {
      await prisma.$runCommandRaw({
        delete: 'ChitScheduleMonth',
        deletes: [
          { q: { groupId }, limit: 0 },
          { q: { groupId: { $oid: groupId } }, limit: 0 },
        ],
      });
    } else {
      await prisma.$runCommandRaw({
        delete: 'ChitScheduleMonth',
        deletes: [{ q: {}, limit: 0 }],
      });
    }
  } catch {
    // Collection may not exist in fresh databases
  }
}

async function deleteGroupCascade(groupId: string) {
  const groupAuctions = await prisma.auction.findMany({
    where: { groupId },
    select: { id: true },
  });
  const auctionIds = groupAuctions.map((a) => a.id);
  if (auctionIds.length > 0) {
    await prisma.bid.deleteMany({ where: { auctionId: { in: auctionIds } } });
  }
  await prisma.payment.deleteMany({ where: { groupId } });
  await prisma.auction.deleteMany({ where: { groupId } });
  await prisma.groupMember.deleteMany({ where: { groupId } });
  await clearLegacyScheduleDocs(groupId);
  await prisma.chitGroup.delete({ where: { id: groupId } });
}

export async function GET() {
  try {
    const agent = await verifySuperAgent();
    if (!agent) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const dbStats = (await prisma.$runCommandRaw({ dbStats: 1, scale: 1 })) as Record<string, unknown>;
    const listCols = (await prisma.$runCommandRaw({ listCollections: 1, nameOnly: true })) as {
      cursor?: { firstBatch?: Array<{ name?: unknown }> };
    };
    const colNames: string[] = (listCols?.cursor?.firstBatch || []).map((c) => String(c.name || ''));

    const collections: Array<{
      name: string;
      count: number;
      dataBytes: number;
      storageBytes: number;
      indexBytes: number;
      totalBytes: number;
    }> = [];

    for (const name of colNames) {
      try {
        const agg = (await prisma.$runCommandRaw({
          aggregate: name,
          pipeline: [{ $collStats: { storageStats: {} } }],
          cursor: {},
        })) as {
          cursor?: {
            firstBatch?: Array<{
              storageStats?: {
                storageSize?: number;
                totalIndexSize?: number;
                count?: number;
                size?: number;
              };
            }>;
          };
        };
        const st = agg?.cursor?.firstBatch?.[0]?.storageStats;
        const storageBytes = Number(st?.storageSize || 0);
        const indexBytes = Number(st?.totalIndexSize || 0);
        collections.push({
          name,
          count: Number(st?.count || 0),
          dataBytes: Number(st?.size || 0),
          storageBytes,
          indexBytes,
          totalBytes: storageBytes + indexBytes,
        });
      } catch {
        collections.push({
          name,
          count: 0,
          dataBytes: 0,
          storageBytes: 0,
          indexBytes: 0,
          totalBytes: 0,
        });
      }
    }

    collections.sort((a, b) => b.count - a.count || b.totalBytes - a.totalBytes);

    const [groups, users] = await Promise.all([
      prisma.chitGroup.findMany({
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          totalAmount: true,
          duration: true,
          _count: {
            select: {
              members: true,
              payments: true,
              auctions: true,
            },
          },
        },
      }),
      prisma.user.findMany({
        where: { id: { not: agent.id } },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          phone: true,
          role: true,
        },
      }),
    ]);

    const dataSize = Number(dbStats?.dataSize || 0);
    const storageSize = Number(dbStats?.storageSize || 0);
    const indexSize = Number(dbStats?.indexSize || 0);

    return NextResponse.json({
      authorized: true,
      dbName: String(dbStats?.db || 'chitflow'),
      totalCollections: Number(dbStats?.collections || collections.length),
      totalObjects: Number(dbStats?.objects || 0),
      dataSize,
      storageSize,
      indexSize,
      totalDiskBytes: storageSize + indexSize,
      collections,
      groups,
      users,
    });
  } catch (error) {
    console.error('DB tools GET error:', error);
    return NextResponse.json({ error: 'Failed to load database stats' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const agent = await verifySuperAgent();
    if (!agent) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const action = String(body?.action || '');
    const targetId = body?.targetId ? String(body.targetId) : '';

    if (action === 'CLEAR_NOTIFICATIONS') {
      const res = await prisma.notification.deleteMany({});
      return NextResponse.json({
        success: true,
        message: `Cleared ${res.count} notification${res.count === 1 ? '' : 's'}.`,
      });
    }

    if (action === 'CLEAR_TRANSACTIONS') {
      const bids = await prisma.bid.deleteMany({});
      const payments = await prisma.payment.deleteMany({});
      const auctions = await prisma.auction.deleteMany({});
      const notifications = await prisma.notification.deleteMany({});
      return NextResponse.json({
        success: true,
        message: `Cleared ${payments.count} payments, ${auctions.count} auctions, ${bids.count} bids, and ${notifications.count} notifications.`,
      });
    }

    if (action === 'DELETE_GROUP') {
      if (!targetId) {
        return NextResponse.json({ error: 'Select a chit group to delete' }, { status: 400 });
      }
      const group = await prisma.chitGroup.findUnique({
        where: { id: targetId },
        select: { id: true, name: true },
      });
      if (!group) {
        return NextResponse.json({ error: 'Chit group not found' }, { status: 404 });
      }

      await deleteGroupCascade(targetId);

      return NextResponse.json({
        success: true,
        message: `Deleted chit group "${group.name}" and all its linked records.`,
      });
    }

    if (action === 'DELETE_USER') {
      if (!targetId) {
        return NextResponse.json({ error: 'Select a user to delete' }, { status: 400 });
      }
      if (targetId === agent.id) {
        return NextResponse.json({ error: 'Cannot delete the active agent account' }, { status: 400 });
      }
      const targetUser = await prisma.user.findUnique({
        where: { id: targetId },
        select: { id: true, name: true, phone: true, mobile: true },
      });
      if (!targetUser) {
        return NextResponse.json({ error: 'User not found' }, { status: 404 });
      }
      if (
        normalizePhone10(targetUser.phone) === SUPER_AGENT_PHONE ||
        normalizePhone10(targetUser.mobile) === SUPER_AGENT_PHONE
      ) {
        return NextResponse.json({ error: 'Protected agent account cannot be deleted' }, { status: 400 });
      }

      const ownedGroups = await prisma.chitGroup.findMany({
        where: { adminId: targetId },
        select: { id: true },
      });
      for (const g of ownedGroups) {
        await deleteGroupCascade(g.id);
      }

      await prisma.bid.deleteMany({ where: { userId: targetId } });
      await prisma.payment.deleteMany({ where: { userId: targetId } });
      await prisma.groupMember.deleteMany({ where: { userId: targetId } });
      await prisma.notification.deleteMany({ where: { userId: targetId } });
      await prisma.user.delete({ where: { id: targetId } });

      return NextResponse.json({
        success: true,
        message: `Deleted user "${targetUser.name || targetUser.phone || targetId}" and linked records.`,
      });
    }

    if (action === 'CLEAR_ALL_CHITS') {
      const bids = await prisma.bid.deleteMany({});
      const payments = await prisma.payment.deleteMany({});
      const auctions = await prisma.auction.deleteMany({});
      const memberships = await prisma.groupMember.deleteMany({});
      const notifications = await prisma.notification.deleteMany({});
      await clearLegacyScheduleDocs();
      const groups = await prisma.chitGroup.deleteMany({});
      return NextResponse.json({
        success: true,
        message: `Cleared ${groups.count} chits, ${memberships.count} enrollments, ${payments.count} payments, ${auctions.count} auctions, ${bids.count} bids, and ${notifications.count} alerts.`,
      });
    }

    if (action === 'FACTORY_RESET') {
      await prisma.bid.deleteMany({});
      await prisma.payment.deleteMany({});
      await prisma.auction.deleteMany({});
      await prisma.groupMember.deleteMany({});
      await prisma.notification.deleteMany({});
      await clearLegacyScheduleDocs();
      await prisma.chitGroup.deleteMany({});
      const usersRes = await prisma.user.deleteMany({
        where: { id: { not: agent.id } },
      });
      return NextResponse.json({
        success: true,
        message: `Database reset complete. Removed ${usersRes.count} other users and all chit records; kept agent ${SUPER_AGENT_PHONE}.`,
      });
    }

    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
  } catch (error) {
    console.error('DB tools POST error:', error);
    return NextResponse.json({ error: 'Database cleanup operation failed' }, { status: 500 });
  }
}
