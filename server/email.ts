import nodemailer from "nodemailer";

// Create reusable transporter object using the default SMTP transport
const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.ethereal.email",
    port: parseInt(process.env.SMTP_PORT || "587"),
    secure: process.env.SMTP_SECURE === "true", // true for 465, false for other ports
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
    },
});

// Helper to get a test account if no credentials are provided
async function ensureTransporter() {
    if (!process.env.SMTP_USER) {
        try {
            console.log("No SMTP credentials found in .env, creating Ethereal test account...");
            const testAccount = await nodemailer.createTestAccount();

            transporter.set("host", "smtp.ethereal.email");
            transporter.set("port", 587);
            transporter.set("secure", false);
            transporter.set("auth", {
                user: testAccount.user,
                pass: testAccount.pass,
            });

            console.log("Ethereal Email Configured:");
            console.log("User:", testAccount.user);
            console.log("Pass:", testAccount.pass);
        } catch (err) {
            console.error("Failed to create Ethereal test account", err);
        }
    }
}

// Ensure transporter is ready on startup
ensureTransporter();

export interface InvitationDetails {
    to: string;
    sessionName: string;
    hostName: string;
    roomCode: string;
    link: string;
}

export async function sendInvitationEmail(details: InvitationDetails) {
    try {
        const info = await transporter.sendMail({
            from: '"PollFlow" <noreply@pollflow.app>', // sender address
            to: details.to, // list of receivers
            subject: `Invitation to Join PollFlow Session: ${details.sessionName}`, // Subject line
            text: `Hello,

You have been invited to join a live session on PollFlow.

Topic: ${details.sessionName}
Host: ${details.hostName}

To join the session, click the link below or use the room code:
Join Link: ${details.link}
Room Code: ${details.roomCode}

See you there!`, // plain text body
            html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 8px;">
          <h2 style="color: #333;">You're Invited!</h2>
          <p>Hello,</p>
          <p>You have been invited to join a live session on <strong>PollFlow</strong>.</p>
          
          <div style="background-color: #f9f9f9; padding: 15px; border-radius: 6px; margin: 20px 0;">
            <p style="margin: 5px 0;"><strong>Topic:</strong> ${details.sessionName}</p>
            <p style="margin: 5px 0;"><strong>Host:</strong> ${details.hostName}</p>
            <p style="margin: 5px 0;"><strong>Room Code:</strong> <span style="font-family: monospace; font-size: 1.2em; background: #eee; padding: 2px 6px; border-radius: 4px;">${details.roomCode}</span></p>
          </div>

          <p>Click the button below to join directly:</p>
          <a href="${details.link}" style="display: inline-block; background-color: #2563eb; color: white; padding: 10px 20px; text-decoration: none; border-radius: 6px; font-weight: bold;">Join Session</a>
          
          <p style="margin-top: 30px; font-size: 0.8em; color: #888;">If the button doesn't work, copy and paste this link: ${details.link}</p>
        </div>
      `, // html body
        });

        console.log("Message sent: %s", info.messageId);

        // Preview only available when sending through an Ethereal account
        const previewUrl = nodemailer.getTestMessageUrl(info);
        if (previewUrl) {
            console.log("Preview URL: %s", previewUrl);
        }

        return true;
    } catch (error) {
        console.error("Error sending email to", details.to, error);
        return false;
    }
}
