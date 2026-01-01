// Tenants
export {
  tenants,
  tenantModules,
  MODULE_KEYS,
  type Tenant,
  type NewTenant,
  type TenantSettings,
  type TenantModule,
  type NewTenantModule,
  type ModuleKey,
} from "./tenants";

// Destinations
export {
  destinations,
  DESTINATION_PRIORITIES,
  type Destination,
  type NewDestination,
  type DestinationHours,
} from "./destinations";

// ZIP Coverage
export {
  zipCoverage,
  type ZipCoverage,
  type NewZipCoverage,
  type ZipCoverageWithDestination,
} from "./zipCoverage";

// Bucket Rules
export {
  bucketRules,
  type BucketRule,
  type NewBucketRule,
  type ZipOverride,
} from "./bucketRules";

// Routing Policies
export {
  routingPolicies,
  DEFAULT_EMERGENCY_POLICY,
  DEFAULT_FALLBACK_CHAIN,
  DEFAULT_EMERGENCY_CHAIN,
  type RoutingPolicy,
  type NewRoutingPolicy,
  type EmergencyPolicy,
} from "./routingPolicy";

// Audit Events
export {
  auditEvents,
  AUDIT_EVENT_TYPES,
  AUDIT_ACTIONS,
  AUDIT_ENTITY_TYPES,
  type AuditEvent,
  type NewAuditEvent,
  type AuditMetadata,
  type AuditEventType,
  type AuditAction,
  type AuditEntityType,
} from "./auditEvents";

// Providers
export {
  providers,
  PROVIDER_CREDENTIALS,
  SCHEDULING_PROVIDERS,
  BOOKING_MODES,
  type Provider,
  type NewProvider,
  type ProviderCredential,
  type ProviderWithDestination,
  type ProviderWithScheduling,
  type SchedulingProviderType,
  type SchedulingProfile,
  type BookingMode,
  type ResolvedBookingOptions,
} from "./providers";

// Tenant Scheduling Configuration
export {
  tenantSchedulingConfigs,
  SCHEDULING_AUTH_METHODS,
  SCHEDULING_INTEGRATION_PROVIDERS,
  type TenantSchedulingConfig,
  type NewTenantSchedulingConfig,
  type SchedulingAuthMethod,
  type SchedulingIntegrationConfig,
  type SchedulingIntegrationProvider,
} from "./schedulingConfig";

