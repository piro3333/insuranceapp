/**
 * SMS Service - Azure Communication Services
 * 
 * Sends SMS messages to callers with provider/scheduling information.
 * Uses the same ACS resource as the voice orchestrator.
 * 
 * Environment Variables:
 * - ACS_CONNECTION_STRING: Azure Communication Services connection string
 * - ACS_SMS_FROM_NUMBER: The phone number to send SMS from (must be provisioned in ACS)
 */

import { SmsClient, SmsSendResult } from "@azure/communication-sms";

let cachedSmsClient: SmsClient | null = null;

/**
 * Get or create the SMS client.
 */
function getSmsClient(): SmsClient {
  if (cachedSmsClient) return cachedSmsClient;

  const connectionString = process.env.ACS_CONNECTION_STRING;
  if (!connectionString) {
    throw new Error("Missing ACS_CONNECTION_STRING environment variable for SMS.");
  }

  cachedSmsClient = new SmsClient(connectionString);
  return cachedSmsClient;
}

/**
 * Get the configured "from" phone number for SMS.
 * Falls back to the same number used for voice calls.
 */
function getFromNumber(): string {
  const fromNumber = process.env.ACS_SMS_FROM_NUMBER ?? process.env.ACS_PHONE_NUMBER;
  if (!fromNumber) {
    throw new Error("Missing ACS_SMS_FROM_NUMBER or ACS_PHONE_NUMBER environment variable.");
  }
  return fromNumber;
}

/**
 * Normalize a phone number to E.164 format for ACS SMS.
 * ACS requires phone numbers in format: +1XXXXXXXXXX
 */
export function normalizePhoneNumber(phone: string): string {
  if (!phone) throw new Error("Phone number is required");

  // Remove all non-digit characters except leading +
  let cleaned = phone.replace(/[^\d+]/g, "");

  // If it starts with +, assume it's already E.164
  if (cleaned.startsWith("+")) {
    return cleaned;
  }

  // If it's 10 digits (US), add +1
  if (cleaned.length === 10) {
    return `+1${cleaned}`;
  }

  // If it's 11 digits starting with 1 (US with country code), add +
  if (cleaned.length === 11 && cleaned.startsWith("1")) {
    return `+${cleaned}`;
  }

  // Otherwise, assume it needs +1 prefix
  return `+1${cleaned}`;
}

export interface SendSmsOptions {
  /** The recipient phone number (will be normalized to E.164) */
  to: string;
  /** The message to send */
  message: string;
  /** Optional tag for tracking/logging */
  tag?: string;
}

export interface SendSmsResult {
  success: boolean;
  messageId?: string;
  errorMessage?: string;
}

/**
 * Send an SMS message to a phone number.
 * 
 * @param options - SMS options including recipient and message
 * @returns Result indicating success/failure
 */
export async function sendSms(options: SendSmsOptions): Promise<SendSmsResult> {
  const { to, message, tag = "general" } = options;

  try {
    const client = getSmsClient();
    const from = getFromNumber();
    const normalizedTo = normalizePhoneNumber(to);

    // ACS SMS has a 1600 character limit per message
    // Longer messages will be split automatically
    const truncatedMessage = message.length > 1600 
      ? message.substring(0, 1597) + "..." 
      : message;

    const sendResults: SmsSendResult[] = await client.send({
      from,
      to: [normalizedTo],
      message: truncatedMessage,
    }, {
      // Enable delivery report for tracking
      enableDeliveryReport: true,
      // Tag for filtering in logs/analytics
      tag,
    });

    const result = sendResults[0];

    if (result.successful) {
      return {
        success: true,
        messageId: result.messageId,
      };
    } else {
      return {
        success: false,
        errorMessage: result.errorMessage ?? "Unknown SMS error",
      };
    }
  } catch (error: any) {
    return {
      success: false,
      errorMessage: error?.message ?? "Failed to send SMS",
    };
  }
}

/**
 * Send provider matching results via SMS.
 * This is a convenience wrapper for the common use case.
 */
export async function sendProviderMatchSms(
  toPhone: string,
  formattedMessage: string
): Promise<SendSmsResult> {
  return sendSms({
    to: toPhone,
    message: formattedMessage,
    tag: "provider-match",
  });
}

