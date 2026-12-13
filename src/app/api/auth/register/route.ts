import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { role, inviteCode } = body;
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() || null : null;
    const phone = typeof body.phone === "string" ? body.phone.trim() || null : null;
    const password = typeof body.password === "string" ? body.password : "";

    if (!name || (!email && !phone) || !password) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    if (role === "ADMIN" && inviteCode !== "dineshchits") {
      return NextResponse.json(
        { error: "Invalid Admin Access Code. You are not authorized." },
        { status: 403 }
      );
    }

    const [existingByEmail, existingByPhone] = await Promise.all([
      email
        ? prisma.user.findFirst({
            where: { email: { equals: email, mode: "insensitive" } },
          })
        : Promise.resolve(null),
      phone
        ? prisma.user.findFirst({
            where: { OR: [{ phone }, { mobile: phone }] },
          })
        : Promise.resolve(null),
    ]);

    if (existingByEmail && existingByPhone && existingByEmail.id !== existingByPhone.id) {
      return NextResponse.json(
        { error: "This email and mobile number belong to different existing accounts" },
        { status: 400 }
      );
    }

    const existingUser = existingByEmail || existingByPhone;
    const hashedPassword = await bcrypt.hash(password, 12);

    if (existingUser) {
      if (role !== "ADMIN") {
        return NextResponse.json(
          { error: "User with this email or phone already exists" },
          { status: 400 }
        );
      }

      if (existingUser.role === "ADMIN") {
        return NextResponse.json(
          { error: "Agent account with this email or phone already exists" },
          { status: 400 }
        );
      }

      const existingPhone =
        existingUser.phone && !existingUser.phone.startsWith("no-phone-")
          ? existingUser.phone
          : existingUser.mobile && !existingUser.mobile.startsWith("no-phone-")
            ? existingUser.mobile
            : null;

      if (phone && existingPhone && existingPhone !== phone) {
        return NextResponse.json(
          { error: "This email is already linked to a different mobile number" },
          { status: 400 }
        );
      }

      const upgraded = await prisma.user.update({
        where: { id: existingUser.id },
        data: {
          name,
          password: hashedPassword,
          role: "ADMIN",
          ...(email ? { email } : {}),
          ...(phone ? { phone, mobile: phone } : {}),
        },
      });

      return NextResponse.json(
        {
          message: "Agent account activated! Your existing member passbook stays linked.",
          userId: upgraded.id,
          upgraded: true,
        },
        { status: 200 }
      );
    }

    const uniqueId = Math.random().toString(36).substring(2, 11) + "-" + Date.now();

    const user = await prisma.user.create({
      data: {
        name,
        password: hashedPassword,
        role: role === "ADMIN" ? "ADMIN" : "MEMBER",
        email: email || `no-email-${uniqueId}@chitflow.com`,
        phone: phone || `no-phone-${uniqueId}`,
        mobile: phone || `no-phone-${uniqueId}`,
      },
    });

    return NextResponse.json(
      { message: "User registered successfully", userId: user.id },
      { status: 201 }
    );
  } catch (error: unknown) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
