import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const adminGroups = await prisma.chitGroup.findMany({
      where: { adminId: session.user.id },
      select: { id: true }
    });
    const adminGroupIds = adminGroups.map((g) => g.id);

    if (adminGroupIds.length === 0) {
      return NextResponse.json([]);
    }

    const payments = await prisma.payment.findMany({
      where: { groupId: { in: adminGroupIds } },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true, mobile: true } },
        membership: { select: { id: true, customName: true } },
        group: {
          select: {
            id: true,
            name: true,
            monthlyContribution: true,
            liftedContribution: true,
            duration: true,
            admin: { select: { name: true, phone: true, mobile: true, upiId: true } },
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    // Deduplicate concurrent duplicate payment docs for the same (groupId, membership/user, month)
    const dedupMap = new Map<string, (typeof payments)[number]>();
    for (const p of payments) {
      const key = `${p.groupId}:${p.membershipId || p.userId}:${p.month}`;
      const existing = dedupMap.get(key);
      if (!existing) {
        dedupMap.set(key, p);
      } else {
        const existingPaid = existing.paidAmount ?? (existing.status === "PAID" ? existing.amount : 0);
        const currentPaid = p.paidAmount ?? (p.status === "PAID" ? p.amount : 0);
        if (p.status === "PAID" && existing.status !== "PAID") {
          dedupMap.set(key, p);
        } else if (currentPaid > existingPaid) {
          dedupMap.set(key, p);
        }
      }
    }

    const sanitized = Array.from(dedupMap.values()).map((p) => ({
      ...p,
      user: {
        ...p.user,
        email: p.user?.email && !p.user.email.endsWith("@chitflow.com") ? p.user.email : null,
      },
    }));

    return NextResponse.json(sanitized);
  } catch (error) {
    console.error("Admin collections error:", error);
    return NextResponse.json({ error: "Failed to fetch collections" }, { status: 500 });
  }
}
