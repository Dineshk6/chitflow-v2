import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  try {
    const { memberId, groupId, membershipId, month, utrNumber, note, amount } = await req.json();

    if (!memberId || !groupId || !month || !utrNumber) {
      return NextResponse.json(
        { error: "Member ID, Group ID, Month, and UTR number are required" },
        { status: 400 }
      );
    }

    const cleanedUtr = String(utrNumber).trim();
    if (cleanedUtr.length < 6) {
      return NextResponse.json(
        { error: "Please enter a valid UPI / UTR reference (at least 6 characters)" },
        { status: 400 }
      );
    }

    const membership = await prisma.groupMember.findFirst({
      where:
        membershipId && !String(membershipId).startsWith('admin-')
          ? { id: String(membershipId), userId: memberId, groupId }
          : { userId: memberId, groupId },
      include: {
        user: { select: { name: true } },
        group: { select: { id: true, name: true, adminId: true, monthlyContribution: true } },
      },
    });

    if (!membership || !membership.group) {
      return NextResponse.json({ error: "Membership not found in this group" }, { status: 404 });
    }

    const targetMonth = Number(month);
    const dueAmount = Number(amount) > 0 ? Number(amount) : membership.group.monthlyContribution;

    const existing = await prisma.payment.findFirst({
      where: {
        groupId,
        month: targetMonth,
        OR: [{ membershipId: membership.id }, { membershipId: null, userId: memberId }],
      },
    });

    const trimmedNote = note ? String(note).trim() : null;

    if (existing) {
      await prisma.payment.update({
        where: { id: existing.id },
        data: {
          paymentMode: "UPI",
          utrNumber: cleanedUtr,
          ...(trimmedNote ? { paymentNote: trimmedNote } : {}),
        },
      });
    } else {
      await prisma.payment.create({
        data: {
          userId: memberId,
          groupId,
          membershipId: membership.id,
          month: targetMonth,
          amount: dueAmount,
          status: "PENDING",
          paymentMode: "UPI",
          utrNumber: cleanedUtr,
          paymentNote: trimmedNote,
        },
      });
    }

    const displayName = membership.customName || membership.user?.name || "Member";
    await prisma.notification.create({
      data: {
        userId: membership.group.adminId,
        type: "info",
        title: "UPI UTR Verification Needed",
        message: `${displayName} submitted UTR "${cleanedUtr}" for ${membership.group.name} (Month ${targetMonth}, ₹${dueAmount.toLocaleString("en-IN")}). Verify in Collections.`,
      },
    });

    return NextResponse.json({
      message: "UTR submitted! Your agent will verify and mark it Paid.",
    });
  } catch (error) {
    console.error("Submit UTR error:", error);
    return NextResponse.json({ error: "Failed to submit UTR" }, { status: 500 });
  }
}

