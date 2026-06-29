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
    // RE-ENABLE SIGNATURE VERIFICATION
    const wh = new Webhook(formattedSecret);
    
    let payload;
    try {
      payload = wh.verify(rawBody, headers) as any;
    } catch (err) {
      console.error("Webhook signature verification failed:", err);
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { user, email_data } = payload;

    const actionType = email_data.email_action_type;
    const tokenHash = email_data.token_hash;
    const redirectTo = email_data.redirect_to;
    
    // Use the host from the incoming request to ensure it points to the Next.js frontend,
    // since Supabase's internal site_url might be misconfigured to point to its own API.
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
    const protocol = req.headers.get("x-forwarded-proto") || "https";
    const siteUrl = `${protocol}://${host}`;

    let subject = "";
    let title = "";
    let actionText = "";
    let description = "";
    
    // SPECIAL CASE: Secure Email Change (Double Confirm vs Single Confirm)
    if (actionType === "email_change") {
      const emailPromises = [];

      // If token_hash_new is present, Secure Email Change is ENABLED.
      // We must send a confirmation to the OLD email address.
      if (email_data.token_hash_new) {
        const confirmUrlOld = `${siteUrl}/auth/confirm?token_hash=${email_data.token_hash_new}&type=email_change&next=${encodeURIComponent(redirectTo)}`;
        emailPromises.push(
          resend.emails.send({
            from: "Rap Battle Archives <noreply@rapbattlearchives.site>",
            to: [user.email],
            subject: "Confirm Email Change Request",
            react: AuthEmail({
              title: "Email Change Requested",
              previewText: "Confirm Email Change Request",
              actionUrl: confirmUrlOld,
              actionText: "Approve Change",
              description: `You requested to change your email to ${user.new_email || 'a new address'}. Please confirm this action.`,
            }) as React.ReactElement,
          })
        );
      }

      // We ALWAYS send a verification to the NEW email address.
      const targetNewEmail = user.new_email || user.email;
      const confirmUrlNew = `${siteUrl}/auth/confirm?token_hash=${email_data.token_hash}&type=email_change&next=${encodeURIComponent(redirectTo)}`;
      
      emailPromises.push(
        resend.emails.send({
          from: "Rap Battle Archives <noreply@rapbattlearchives.site>",
          to: [targetNewEmail],
          subject: "Verify Your New Email",
          react: AuthEmail({
            title: "Verify New Email",
            previewText: "Verify Your New Email",
            actionUrl: confirmUrlNew,
            actionText: "Verify Email",
            description: `Please verify that this is your new email address for Rap Battle Archives.`,
          }) as React.ReactElement,
        })
      );

      const results = await Promise.all(emailPromises);
      const errors = results.map(r => r.error).filter(Boolean);

      if (errors.length > 0) {
        console.error("Resend Error(s):", errors);
        return NextResponse.json({ error: errors[0] }, { status: 400 });
      }
      
      return NextResponse.json({ success: true }, { status: 200 });
    }

    const confirmUrl = `${siteUrl}/auth/confirm?token_hash=${tokenHash}&type=${actionType}&next=${encodeURIComponent(redirectTo)}`;

    switch (actionType) {
      case "signup":
        subject = "Confirm your signup";
        title = "Welcome to Rap Battle Archives";
        actionText = "Confirm your email";
        description = "You're one step away from joining Rap Battle Archives. Click the button below to verify your email address.";
        break;
      case "recovery":
        subject = "Reset your password";
        title = "Password Reset";
        actionText = "Reset Password";
        description = "You requested a password reset. Click the button below to securely update your password.";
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
      from: "Rap Battle Archives <noreply@rapbattlearchives.site>",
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
