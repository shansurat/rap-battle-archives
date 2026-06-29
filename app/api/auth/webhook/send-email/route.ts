import { NextResponse } from "next/server";
import { Resend } from "resend";
import { AuthEmail } from "@/emails/AuthEmailTemplate";
import { Webhook } from "standardwebhooks";

const resend = new Resend(process.env.RESEND_API_KEY || "re_dummy");

export async function POST(req: Request) {
  try {
    const secret = process.env.SUPABASE_WEBHOOK_SECRET;
    if (!secret) {
      console.error("Missing SUPABASE_WEBHOOK_SECRET");
      return NextResponse.json({ error: "Configuration Error" }, { status: 500 });
    }

    // Get the raw body for signature verification
    const rawBody = await req.text();
    
    // Get headers as a standard record
    const headers: Record<string, string> = {};
    req.headers.forEach((value, key) => {
      headers[key] = value;
    });

    console.log("--- WEBHOOK DEBUG ---");
    console.log("Headers:", JSON.stringify(headers, null, 2));
    console.log("Raw Body:", rawBody);
    console.log("---------------------");

    let formattedSecret = secret;
    if (formattedSecret.startsWith("v1,")) {
      formattedSecret = formattedSecret.substring(3);
    }
    // TEMPORARY BYPASS FOR DEBUGGING
    // const wh = new Webhook(formattedSecret);
    
    let payload;
    try {
      payload = JSON.parse(rawBody);
      // payload = wh.verify(rawBody, headers) as any;
    } catch (err) {
      console.error("Payload parsing failed:", err);
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    const { user, email_data } = payload;

    const actionType = email_data.email_action_type;
    const tokenHash = email_data.token_hash;
    const redirectTo = email_data.redirect_to;
    // We assume the site_url in Supabase settings is properly set to the frontend URL
    const siteUrl = email_data.site_url;

    const confirmUrl = `${siteUrl}/auth/confirm?token_hash=${tokenHash}&type=${actionType}&next=${encodeURIComponent(redirectTo)}`;

    let subject = "";
    let title = "";
    let actionText = "";
    let description = "";

    switch (actionType) {
      case "signup":
        subject = "Confirm your signup";
        title = "Welcome to The Archives";
        actionText = "Confirm your email";
        description = "You're one step away from joining Rap Battle Archives. Click the button below to verify your email address.";
        break;
      case "recovery":
        subject = "Reset your password";
        title = "Password Reset";
        actionText = "Reset Password";
        description = "You requested a password reset. Click the button below to choose a new password.";
        break;
      case "email_change":
        subject = "Confirm your new email";
        title = "Email Change Requested";
        actionText = "Confirm Email Change";
        description = "You requested to change your email address. Click the button below to confirm your new email.";
        break;
      case "magiclink":
        subject = "Your magic link";
        title = "Magic Link Login";
        actionText = "Log In";
        description = "Click the button below to instantly log in to your account.";
        break;
      default:
        subject = "Action required";
        title = "Action Required";
        actionText = "Continue";
        description = "Please confirm this action to continue.";
    }

    const { data, error } = await resend.emails.send({
      from: "The Archives <noreply@rapbattlearchives.com>",
      to: [user.email],
      subject: subject,
      react: AuthEmail({
        title,
        previewText: subject,
        actionUrl: confirmUrl,
        actionText,
        description,
      }) as React.ReactElement,
    });

    if (error) {
      console.error("Resend Error:", error);
      return NextResponse.json({ error }, { status: 400 });
    }

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("Webhook Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
