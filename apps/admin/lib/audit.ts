import { getDb } from "./db";
import {
  auditEvents,
  type NewAuditEvent,
  type AuditAction,
  type AuditEntityType,
} from "@openscope/db/schema";
import type { AdminUser } from "./auth";

/**
 * Audit Logging Service
 *
 * Records all configuration changes for compliance and debugging.
 * The audit_events table is append-only (no updates/deletes).
 */

interface AuditContext {
  user: AdminUser;
  ipAddress?: string;
  userAgent?: string;
  requestId?: string;
}

/**
 * Log an audit event.
 *
 * @param entityType - Type of entity being modified
 * @param entityId - ID of the entity
 * @param action - The action performed
 * @param context - Request context (user, IP, etc.)
 * @param beforeState - State before the change (null for creates)
 * @param afterState - State after the change (null for deletes)
 * @param tenantId - Tenant scope (null for system-level events)
 */
export async function logAuditEvent(
  entityType: AuditEntityType,
  entityId: string | null,
  action: AuditAction,
  context: AuditContext,
  beforeState: unknown | null,
  afterState: unknown | null,
  tenantId?: string
): Promise<void> {
  const db = getDb();

  const eventType = `${entityType}.${action}`;

  const event: NewAuditEvent = {
    tenantId: tenantId ?? null,
    eventType,
    entityType,
    entityId: entityId ?? undefined,
    action,
    actorId: context.user.id !== "system" ? context.user.id : undefined,
    actorEmail: context.user.email,
    actorType: "admin",
    beforeState: beforeState ? JSON.parse(JSON.stringify(beforeState)) : null,
    afterState: afterState ? JSON.parse(JSON.stringify(afterState)) : null,
    metadata: context.requestId ? { requestId: context.requestId } : undefined,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  };

  try {
    await db.insert(auditEvents).values(event);
  } catch (err) {
    // Log but don't fail the request if audit logging fails
    console.error("[audit] Failed to log audit event:", err);
  }
}

/**
 * Convenience function for create events
 */
export async function auditCreate(
  entityType: AuditEntityType,
  entityId: string,
  context: AuditContext,
  afterState: unknown,
  tenantId?: string
): Promise<void> {
  await logAuditEvent(entityType, entityId, "create", context, null, afterState, tenantId);
}

/**
 * Convenience function for update events
 */
export async function auditUpdate(
  entityType: AuditEntityType,
  entityId: string,
  context: AuditContext,
  beforeState: unknown,
  afterState: unknown,
  tenantId?: string
): Promise<void> {
  await logAuditEvent(entityType, entityId, "update", context, beforeState, afterState, tenantId);
}

/**
 * Convenience function for delete events
 */
export async function auditDelete(
  entityType: AuditEntityType,
  entityId: string,
  context: AuditContext,
  beforeState: unknown,
  tenantId?: string
): Promise<void> {
  await logAuditEvent(entityType, entityId, "delete", context, beforeState, null, tenantId);
}

