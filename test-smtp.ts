import nodemailer from "nodemailer";
import dotenv from "dotenv";

dotenv.config();

async function testEmail() {
  console.log("--- SMTP Diagnostic Tool ---");
  console.log(`Host: ${process.env.SMTP_HOST}`);
  console.log(`Port: ${process.env.SMTP_PORT}`);
  console.log(`User: ${process.env.SMTP_USER}`);

  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.error("❌ ERROR: Missing SMTP_USER or SMTP_PASS in .env file");
    return;
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || "587"),
    secure: process.env.SMTP_SECURE === "true",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  try {
    console.log("\nAttempting to verify SMTP connection...");
    await transporter.verify();
    console.log("\n✅ SUCCESS: Connection to SMTP server is working!");

    console.log("\nAttempting to send a test email to yourself...");
    const info = await transporter.sendMail({
      from: `"PollFlow Test" <${process.env.SMTP_USER}>`,
      to: process.env.SMTP_USER,
      subject: "PollFlow SMTP Test",
      text: "If you see this, your SMTP configuration is perfect!",
    });

    console.log(`\n✅ TEST EMAIL SENT! Message ID: ${info.messageId}`);
    console.log("Check your inbox (and spam).");

  } catch (error) {
    console.error("\n❌ FAILED: Error occurred during test:");
    console.error(error);

    if (String(error).includes("Invalid login") || String(error).includes("Authentication failed")) {
      console.log("\n💡 SUGGESTION: This is almost certainly because you need a Gmail 'App Password'.");
      console.log("Go to: https://myaccount.google.com/apppasswords to create one.");
    }
  }
}

testEmail();
