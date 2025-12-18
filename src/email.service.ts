/* eslint-disable prettier/prettier */
import { Injectable, Logger, Optional } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import * as QRCode from 'qrcode';
import { VcIssuanceService } from './vc-issuance.service';


@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: nodemailer.Transporter;

  // constructor(
  //  private readonly vcIssuanceService: VcIssuanceService)
  //   {
  constructor(@Optional() private readonly vcIssuanceService?: VcIssuanceService){
    this.logger.log('Initializing EmailService...');

    // Log environment variables (for debugging, remove sensitive info in production)
    this.logger.debug(`EMAIL_HOST: ${process.env.EMAIL_HOST}`);
    this.logger.debug(`EMAIL_PORT: ${process.env.EMAIL_PORT}`);
    this.logger.debug(`EMAIL_USER: ${process.env.EMAIL_USER}`);
    // Do not log EMAIL_PASS in production

   try {
  const isProd = process.env.NODE_ENV === 'production';

  // Prefer explicit SMTP host; fall back to localhost (Mailpit/MailHog) for dev
  const host =
    process.env.EMAIL_SMTP_HOST ||
    process.env.EMAIL_HOST ||
    'localhost'; // dev default

  // Default port: 1025 for localhost dev, else 587
  const port = Number(
    process.env.EMAIL_PORT || (host === 'localhost' ? 1025 : 587)
  );

  // Encryption mode:
  //  - 'ssl'/'smtps' => secure TLS on connect (usually 465)
  //  - 'starttls'/'tls' => upgrade after connect (usually 587)
  //  - unset => infer by port
  const enc = (process.env.EMAIL_ENCRYPTION || (port === 465 ? 'ssl' : 'starttls')).toLowerCase();
  const secure     = enc === 'ssl' || enc === 'smtps' || port === 465;
  const requireTLS = enc === 'starttls' || enc === 'tls';

  // Auth only if provided (localhost dev SMTPs usually don't need it)
  const auth = (process.env.EMAIL_USER && process.env.EMAIL_PASS)
    ? { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
    : undefined;

  // In prod, verify certs unless explicitly disabled
  const rejectUnauthorized = isProd ? process.env.EMAIL_TLS_REJECT_UNAUTHORIZED !== 'false' : false;

  // Optional EHLO name; and a default From if none provided
  const name = process.env.EMAIL_NAME || (process.env.EMAIL_USER?.split('@')[1]);
  const defaultFrom = process.env.EMAIL_FROM || (process.env.EMAIL_USER ? `Bhutan NDI <${process.env.EMAIL_USER}>` : undefined);

  this.transporter = nodemailer.createTransport({
    name,
    host,
    port,
    secure,       // true for 465 (SSL), false for 587 (STARTTLS)
    requireTLS,   // enforce STARTTLS when applicable
    auth,
    tls: { rejectUnauthorized },
  });

  // Save a default From for your send calls (optional)
  (this as any)._defaultFrom = defaultFrom;

  this.logger.log(`Email transporter created (host=${host} port=${port} secure=${secure} requireTLS=${requireTLS}).`);

  this.transporter.verify((error) => {
    if (error) this.logger.error('Transporter verification failed:', error);
    else this.logger.log('Transporter verified: Server is ready to take our messages');
  });
} catch (err) {
  this.logger.error('Error creating email transporter:', err);
}
   }

 async sendFinalDocumentEmail(
  email: string,
  documentId: string,
  documentHash: string,
  documentViewUrl: string,
  documentName: string,
  holderDid?: string
): Promise<any> {
  this.logger.log(`Preparing to send final document email to ${email}`);

  const enableVc = (process.env.ENABLE_VC_ISSUANCE || '').toLowerCase() === 'true';
  this.logger.log(`VC gate → toggle=${enableVc} svc=${!!this.vcIssuanceService} holderDid=${!!holderDid}`);

  if (enableVc && this.vcIssuanceService && holderDid) {
    // ---- VC ON path ----
    const { qrBuffer: vcQrBuffer, deepLink } =
      await this.vcIssuanceService.issueDocumentVc(
        documentId, documentHash, documentViewUrl, holderDid
      );

    const html = `<!DOCTYPE html><html><head><style>
      body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
      .container { max-width: 600px; margin: 0 auto; padding: 20px; }
      .header { text-align: center; margin-bottom: 20px; }
      .divider { border-top: 1px solid #ddd; margin: 20px 0; }
      .qr-section { text-align: center; margin: 20px 0; }
      a { color: #5AC893; text-decoration: none; }
    </style></head><body>
      <div class="container">
        <div class="header"><h2>Bhutan NDI Digital Signature Portal</h2></div>
        <p>Hello,</p>
        <p>Your final signed document "<strong>${documentName}</strong>" (ID: <strong>${documentId}</strong>) is now ready.</p>
        <p><a href="${documentViewUrl}"> view it here and download</a></p>
        <div class="divider"></div>
        <p>Scan the QR code below to receive this document as a Verifiable Credential in your Bhutan NDI Wallet:</p>
        <div class="qr-section">
          <img src="cid:vcqr" alt="VC QR Code" style="width:200px; height:200px;"/>
          <br/>
          <a href="${deepLink}" style="display:inline-block;margin-top:12px;padding:10px 20px;background-color:#5AC893;color:white;text-decoration:none;font-weight:bold;border-radius:5px;">
            Open in NDI Wallet
          </a>
        </div>
      </div>
    </body></html>`;

    const mailOptions = {
      from: process.env.EMAIL_FROM,
      to: email,
      subject: 'Your Final Signed Document & Verifiable Credential',
      text: `Hello,

Your final signed document "${documentName}" (ID: ${documentId}) is now ready.
You can view it at: ${documentViewUrl}

Thank you.`,
      html,
      attachments: [{ filename: 'credential-qr.png', content: vcQrBuffer, cid: 'vcqr' }],
    };

    const info = await this.transporter.sendMail(mailOptions);
    this.logger.log(`Final document email (VC) sent to ${email}. Message ID: ${info.messageId}`);
    return info;

  } else {
    // ---- Plain email path ----
    const html = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { text-align: center; margin-bottom: 20px; }
    a { color: #5AC893; text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h2>Bhutan NDI Digital Signature Portal</h2>
    </div>
    <p>Hello,</p>
    <p>
      Your final signed document
      "<strong>${documentName}</strong>" (ID: <strong>${documentId}</strong>)
      is now ready.
    </p>
    <p>
      <a href="${documentViewUrl}">View / Download the document</a>
    </p>
    <p>Thank you.</p>
  </div>
</body>
</html>
    `;

    const mailOptions = {
      from: process.env.EMAIL_FROM,
      to: email,
      subject: 'Your Signed Document is Ready',
      text: `Hello,

Your final signed document "${documentName}" (ID: ${documentId}) is now ready.
View/download: ${documentViewUrl}

Thank you.`,
      html,
    };

    try {
      const info = await this.transporter.sendMail(mailOptions);
      this.logger.log(`Final document email sent to ${email}. Message ID: ${info.messageId}`);
      return info;
    } catch (error) {
      this.logger.error(`Error sending final document email to ${email}:`, error);
      throw error;
    }
  }
}


  async sendNextSignatoryQRCodeEmail(
    email: string,
    documentId: string,
    responseData: any
  ): Promise<any> {
    this.logger.log(`Preparing next-signatory email with QR to ${email}`);
    const next = responseData.nextSignatory;
    if (!next) throw new Error('No nextSignatory in responseData');
  
    const payload = {
      documentId: responseData.documentId,
      documentHash: responseData.newDocumentHash,
      documentViewUrl: responseData.documentViewUrl,
      organizationId: responseData.orgId,
      currentRecipientId: next.id,
      signatureCoordinates: next.signatureCoordinates,
      recipient: {
        id: next.id,
        name: next.name,
        email: next.email,
        cid: next.cid,
        order: next.order,
        recipientId: next.signatureCoordinates.recipientId,
      },
    };
  
    const jsonString = JSON.stringify(payload);
    const base64Payload = Buffer.from(jsonString).toString('base64');
    const frontendUrl = process.env.FRONTEND_URL;
    const qrUrl = `${frontendUrl}/api/process-document?data=${encodeURIComponent(base64Payload)}`;
    const signingDeepLink = `https://bhutanndi.app.link/?t=${encodeURIComponent(qrUrl)}`;


  
    let qrCodeBuffer: Buffer;
    try {
      qrCodeBuffer = await QRCode.toBuffer(qrUrl);
    } catch (err) {
      this.logger.error('QR code generation failed', err);
      throw err;
    }
  
    const nextSignatoryName = next.name || 'Signatory';
    const recipientOrder = next.order || 1;
    const totalRecipients = responseData.totalRecipients || responseData.recipientsLength || '';
  
    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            line-height: 1.6;
            color: #333;
            background-color: #ffffff;
          }
          .container {
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
          }
          .signatory-badge {
            background-color: #e9f5f1;
            color: #2a7a5d;
            padding: 8px 16px;
            border-radius: 50px;
            display: inline-block;
            font-weight: 600;
            font-size: 14px;
            margin: 15px 0;
          }
          .credential-box {
            background-color: #f8f9fa;
            border-left: 4px solid #5AC893;
            padding: 20px;
            border-radius: 8px;
            margin: 25px auto;
            max-width: 500px;
          }
          .credential-box h3 {
            color: #2a7a5d;
            margin: 0 0 15px;
            font-size: 16px;
          }
          .credential-name {
            background-color: white;
            padding: 12px;
            border-radius: 6px;
            text-align: center;
            border: 1px solid #e0e0e0;
            font-weight: 700;
            color: #333;
            font-size: 16px;
            margin: 15px 0;
          }
          .steps ol {
            padding-left: 25px;
          }
          .option-card {
            background-color: white;
            border-radius: 8px;
            border: 1px solid #e0e0e0;
            padding: 20px;
            text-align: center;
            margin: 15px auto;
            max-width: 500px;
          }
          .button {
            display: inline-block;
            background-color: #5AC893;
            color: #FFFFFF !important;
            padding: 12px 30px;
            text-decoration: none;
            border-radius: 50px;
            font-weight: bold;
            text-transform: uppercase;
            font-size: 14px;
            margin-top: 20px;
          }
          .qrcode img {
            width: 180px;
            height: auto;
            margin-top: 20px;
          }
          .or-divider {
            text-align: center;
            margin: 25px auto;
            position: relative;
          }
          .or-divider::before, .or-divider::after {
            content: "";
            position: absolute;
            top: 50%;
            width: 45%;
            height: 1px;
            background-color: #cccccc;
          }
          .or-divider::before { left: 0; }
          .or-divider::after { right: 0; }
          .or-text {
            display: inline-block;
            padding: 0 10px;
            background-color: #ffffff;
            color: #888888;
            font-size: 14px;
          }
          .footer-text {
            text-align: center;
            margin-top: 30px;
            color: #666666;
            font-size: 14px;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <p>Hello ${nextSignatoryName},</p>
          <p>A document has been shared with you for digital signature. Please review and sign it using one of the methods below.</p>
          <div style="text-align: center;">
            <div class="signatory-badge">
              You are signatory #${recipientOrder} of ${totalRecipients}
            </div>
          </div>
  
          <div class="credential-box">
            <h3>Required Credential</h3>
            <p>Please ensure you have the following self-attested credential in your Bhutan NDI Wallet:</p>
            <div class="credential-name">E-SIGNATURE</div>
            <div class="steps">
              <p>If you don't have one, complete these steps:</p>
              <ol>
                <li>Open Bhutan NDI Wallet</li>
                <li>Click the "More" button in the bottom menu bar</li>
                <li>Go to "Self Attested Credentials"</li>
                <li>Select "E-Signature" and fill out the fields</li>
                <li>Click "Save" to receive your self-attested E-Signature</li>
              </ol>
            </div>
          </div>
  
          <h3 style="text-align:center; margin-top: 30px;">Choose how to sign your document</h3>
  
          <div class="option-card">
            <div style="color: #5AC893; font-weight: bold; margin-bottom: 10px;">OPTION 1</div>
            <div>Click the button below to open the Bhutan NDI Wallet directly on this device</div>
            <a href="${signingDeepLink}" class="button">OPEN BHUTAN NDI WALLET</a>
          </div>
  
          <div class="or-divider">
            <span class="or-text">OR</span>
          </div>
  
          <div class="option-card">
            <div style="color: #5AC893; font-weight: bold; margin-bottom: 10px;">OPTION 2</div>
            <div>Scan this QR Code with Bhutan NDI Wallet</div>
            <div class="qrcode">
              <img src="cid:qrcode" alt="QR Code">
            </div>
          </div>
  
          <p class="footer-text">After accessing the document, you will be directed to the signature page where you can review and apply your digital signature.</p>
          <p class="footer-text">Thank you for using the Bhutan NDI Digital Signature Portal.</p>
        </div>
      </body>
      </html>
    `;
  
    const mailOptions = {
      from: process.env.EMAIL_FROM,
      to: email,
      subject: 'Action Required: Please Sign Your Document (QR Code Attached)',
      html: htmlContent,
      attachments: [
        {
          filename: 'qrcode.png',
          content: qrCodeBuffer,
          cid: 'qrcode',
        },
      ],
    };
  
    try {
      const info = await this.transporter.sendMail(mailOptions);
      this.logger.log(`Next-signatory email sent to ${email}: ${info.messageId}`);
      return info;
    } catch (err) {
      this.logger.error(`Error sending next-signatory email to ${email}`, err);
      throw err;
    }
  }  


  async sendSigningDeniedNotification(
  emails: string[],
  deniedBy: { name: string; email: string }
): Promise<void> {
  const subject = `Signing Denied by ${deniedBy.name}`;
  const html = `
    <p>Dear recipient,</p>
    <p>We regret to inform you that the digital signature process has been halted.</p>
    <p><strong>${deniedBy.name}</strong> (${deniedBy.email}) has denied to sign the document.</p>
    <p>No further signatures will be collected.</p>
    <p>Thank you.</p>
  `;

  for (const email of emails) {
    await this.transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to: email,
      subject,
      html,
    });
  }
}


async sendFinalDocumentToCreatorEmail(
  creatorEmail: string,
  documentId: string,
  finalHash: string,
  documentViewUrl: string,
  documentName: string,
) {
  const subject = `All Signatures Completed for "${documentName}"`;

  const html = `
  <html>
    <body style="font-family: Arial, sans-serif; color:#333;">
      <div style="max-width:640px;margin:0 auto;">
        <h2>Document Fully Signed</h2>
        <p>
          Congratulations! Your document <strong>"${documentName}"</strong>
          has been <strong>fully signed</strong> by all required parties.
        </p>
        <p>
          You can now download or review the final signed version using the link below:
        </p>
        <p style="margin:16px 0;">
          <a href="${documentViewUrl}"
             style="background-color:#5AC893;color:white;padding:10px 18px;border-radius:6px;text-decoration:none;">
            View Signed Document
          </a>
        </p>
       
        <p style="margin-top:20px;font-size:13px;color:#777;">
          This email was sent automatically by the Bhutan NDI Digital Signature platform.
        </p>
      </div>
    </body>
  </html>
  `;

  const text = `
Document Fully Signed

Your document "${documentName}" has been fully signed by all recipients.

Document ID: ${documentId}
Final Hash: ${finalHash}

View the signed document here: ${documentViewUrl}
`;

  try {
    const info = await this.transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to: creatorEmail,
      subject,
      text,
      html,
    });
    this.logger.debug(`Final creator email sent to ${creatorEmail}: ${info.messageId}`);
    return info;
  } catch (e) {
    this.logger.warn(`Failed to send final creator email to ${creatorEmail}`, e as any);
    throw e;
  }
}
async sendCreatorTrackingEmail(
  creatorEmail: string,
  input: { documentId: string; documentName: string; totalRecipients: number }
) {
  const subject = `Document Created — Tracking ID ${input.documentId}`;

  const html = `
<!DOCTYPE html>
<html>
  <head>
    <meta charset="UTF-8" />
    <style>
      body {
        font-family: Arial, Helvetica, sans-serif;
        color: #333;
        background-color: #f8fafc;
        margin: 0;
        padding: 0;
      }
      .container {
        max-width: 600px;
        margin: 30px auto;
        background: #fff;
        border-radius: 12px;
        box-shadow: 0 2px 5px rgba(0,0,0,0.06);
        padding: 24px 28px;
      }
      h2 {
        color: #111827;
        font-size: 20px;
        margin-bottom: 10px;
      }
      p {
        font-size: 14px;
        line-height: 1.6;
        margin-bottom: 12px;
      }
      .info-box {
        background: #f9fafb;
        border: 1px solid #e5e7eb;
        border-radius: 10px;
        padding: 16px;
        margin-top: 16px;
      }
      .label {
        font-size: 13px;
        color: #6b7280;
        margin-bottom: 4px;
      }
      .id-input {
        width: 100%;
        border: 1px dashed #d1d5db;
        border-radius: 6px;
        padding: 10px;
        font-size: 15px;
        font-family: 'Courier New', monospace;
        color: #111827;
        background: #fff;
      }
      .footer {
        text-align: center;
        color: #9ca3af;
        font-size: 12px;
        margin-top: 24px;
      }
    </style>
  </head>
  <body>
    <div class="container">
      <h2>Your document has been created</h2>
      <p>
        You’ve successfully created the document <strong>${input.documentName || 'Untitled Document'}</strong>.
      </p>
      <p>
        The first signatory has been notified. You can use the tracking ID below
        in the <strong>Digital Signature Portal</strong> to check the live signing status
        — including who has signed and who’s next.
      </p>

      <div class="info-box">
        <div class="label">Tracking ID</div>
        <input class="id-input" type="text" value="${input.documentId}" readonly />

        <div class="label" style="margin-top:12px;">Total Signatories</div>
        <div style="font-weight:bold; font-size:15px;">${input.totalRecipients}</div>
      </div>

      <p style="margin-top:20px; font-size:13px; color:#6b7280;">
        Tip: Click or tap the tracking ID above to copy it.
      </p>

      <div class="footer">
        Bhutan NDI Digital Signature Portal<br/>
        This is an automated message — please do not reply.
      </div>
    </div>
  </body>
</html>
`;

  const text = `
Your document has been created.

Title: ${input.documentName || 'Untitled Document'}
Tracking ID: ${input.documentId}
Total Signatories: ${input.totalRecipients}

Use this Tracking ID in the Digital Signature Portal to view progress and signing status.
`;

  const info = await this.transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: creatorEmail,
    subject,
    text,
    html,
  });
  this.logger.debug(`Creator tracking email sent to ${creatorEmail}: ${info.messageId}`);
  return info;
}

  
}
