# OpenScope Routing Infrastructure

Multi-tenant care routing system for health system partners.

## What We Built

**Plain English:** A NON-EMERGENT navigation engine that directs patients to the right care destination based on their symptoms and location. Health systems (tenants) configure their own urgent care centers, primary care clinics, and access center callbacks. When a patient describes symptoms, the system categorizes them into one of 13 buckets (respiratory, cardiac, etc.), checks what's available in their ZIP code, and returns ranked destinations with a fallback chain. If emergency indicators are detected (user says "this is an emergency" or symptom engine flags red), routing STOPS and we show a safety message to call 911 or go to the ER—we don't route to ERs, we just get out of the way. For appointment-based destinations like primary care, patients also see a list of individual providers to choose from. Everything is tenant-isolated, audit-logged, and built for HIPAA compliance—no PHI stored, no transcripts logged, ZIP codes masked in telemetry.

**Technical:** Postgres-backed multi-tenant routing with Row-Level Security. Drizzle ORM schemas in `packages/db` define tenants, destinations (abstract service endpoints), providers (for appointment-based presentation), ZIP coverage mappings, bucket rules, and routing policies. Resolution algorithm in `apps/routing-api` (Azure Functions) checks for safety interrupt first (user_marked_emergency OR red_flag → stop and return safety message), then performs bucket preference lookup, ZIP filtering, and service-line fallback chains (UC→PCP→AC). Admin dashboard in `apps/admin` (Next.js) provides CRUD for all entities with immutable audit trail. Provider selection is presentation-only—routing returns destinations, providers are fetched post-routing via `/destinations/:id/providers`. Shared taxonomy package exports 13 symptom buckets and 7 service lines as TypeScript constants.

## ⚠️ Important: Non-Emergent Only

**OpenScope is NOT a triage or emergency routing tool.**

If emergency indicators are detected:
- `user_marked_emergency = true` (user explicitly says "this is an emergency")
- `red_flag = true` (symptom engine detects concerning patterns)

Routing **STOPS** immediately. We return a `SAFETY_INTERRUPT` response with:
- A message telling the user to seek emergency care
- Instructions to call 911 or go to nearest ER
- **No destination ranking, no ER routing, no ZIP-based logic**

This is a good-samaritan safety off-ramp, not triage.

## Architecture Overview

```
packages/
├── taxonomy/          # Shared constants: 13 symptom buckets, service lines
├── db/                # Drizzle schema, migrations, tenant utilities

apps/
├── routing-api/       # Azure Functions - routing resolution endpoints
├── admin/             # Next.js - admin dashboard + config CRUD route handlers
├── voice-orchestrator/  # (existing) Voice AI integration
├── insurance-api/     # (existing) Insurance RAG system
```

**v1 Design Decision:** Config CRUD lives in `apps/admin` as Next.js route handlers.
This keeps the admin self-contained for rapid iteration. Long-term, we may move
config endpoints to `routing-api` for cleaner API separation.

## Quick Start

### 1. Install Dependencies

```bash
# From repo root
npm install

# Build packages
cd packages/taxonomy && npm run build
cd ../db && npm run build
```

### 2. Set Up Database

```bash
# Create PostgreSQL database
createdb openscope

# Run migrations (generated under packages/db/drizzle/)
cd packages/db
DATABASE_URL=postgresql://localhost/openscope npm run db:push
```

### 3. Start Services

```bash
# Terminal 1: Admin Dashboard (port 3001)
cd apps/admin
npm run dev

# Terminal 2: Routing API (Azure Functions default port 7071)
cd apps/routing-api
npm run build
func start
# Or with custom port: func start --port 7072
```

## API Endpoints

### POST /routing/resolve

Resolve care destinations for non-emergent navigation.

**Request:**
```json
{
  "tenant_id": "uuid",
  "zip": "10001",
  "bucket": "respiratory",
  "user_marked_emergency": false,
  "red_flag": false
}
```

**Response (Normal Routing):**
```json
{
  "request_id": "req_abc123",
  "type": "ROUTING_SUCCESS",
  "routing_performed": true,
  "destinations": [
    {
      "id": "uuid",
      "name": "ACME Urgent Care - Downtown",
      "service_line": "urgent_care",
      "phone": "+1-555-0100",
      "scheduling_url": "https://...",
      "requires_provider_selection": false,
      "match_reason": "Bucket 'respiratory' preference for urgent_care"
    }
  ],
  "tenant": { "id": "uuid", "name": "ACME Health" }
}
```

**Response (Safety Interrupt):**
```json
{
  "request_id": "req_xyz789",
  "type": "SAFETY_INTERRUPT",
  "routing_performed": false,
  "message": "OpenScope is designed for non-emergency health navigation. Based on your response, we recommend seeking immediate medical attention.",
  "instructions": [
    "If you are experiencing a medical emergency, call 911 immediately.",
    "Go to your nearest emergency room for immediate evaluation.",
    "If you're unsure, err on the side of caution and seek emergency care."
  ],
  "explanation": {
    "reason": "user_marked_emergency"
  },
  "tenant": { "id": "uuid", "name": "ACME Health" }
}
```

### POST /routing/simulate

Same as `/resolve` but includes full explanation for debugging.

### GET /api/destinations/:id/providers

Fetch providers for an appointment-based destination.

**Query Parameters:**
- `active_only` (boolean, default: true) - Only return active providers
- `accepting_only` (boolean, default: true) - Only return providers accepting new patients
- `limit` (number, default: 3) - Maximum providers to return

**Response (UC destination - facility only):**
```json
{
  "destination": {
    "id": "uuid",
    "name": "ACME Urgent Care - Downtown",
    "service_line": "urgent_care",
    "requires_provider_selection": false,
    "phone": "+1-555-0100"
  },
  "providers": [],
  "message": "This destination does not require provider selection"
}
```

**Response (PCP destination - with providers):**
```json
{
  "destination": {
    "id": "uuid",
    "name": "ACME Primary Care",
    "service_line": "primary_care",
    "requires_provider_selection": true,
    "phone": "+1-555-0200",
    "scheduling_url": "https://schedule.acme-health.com"
  },
  "providers": [
    {
      "id": "uuid",
      "display_name": "Dr. Jane Smith",
      "credentials": "MD",
      "specialty": "Family Medicine",
      "is_active": true,
      "accepts_new_patients": true,
      "scheduling_url": "https://schedule.acme-health.com/dr-smith",
      "photo_url": null
    }
  ]
}
```

## Routing Algorithm

### Safety Interrupt (First Check)

| Trigger | Behavior |
|---------|----------|
| `user_marked_emergency = true` | **STOP** - Return safety message, no routing |
| `red_flag = true` | **STOP** - Return safety message, no routing |

**This is NOT triage.** We do not route to ERs. We simply display a safety message
and get out of the way. The user is told to call 911 or go to the nearest ER.

### Non-Emergent Routing

Only runs if NO emergency indicators are present.

**Fallback Chain:** UC → PCP → Access Center

**Resolution Steps:**

1. **Load Bucket Rules**
   - Bucket rules are **tenant-wide** (not per-ZIP)
   - Checks `bucket_rules` table for tenant + bucket
   - Optional: ZIP-specific overrides within the rule

2. **ZIP Coverage Filter**
   - `zip_coverage` determines which destinations exist for that ZIP
   - Only destinations with active coverage are considered

3. **Service Line Matching**
   - Walk the fallback chain (bucket preference or default)
   - Return destinations matching each service line in priority order
   - **Skip any "emergency" service line** - we never route to ED

4. **Destination Selection**
   - Returns up to 3 abstract destinations (configurable)
   - Includes match reason for transparency

**Key Clarification:** Destinations are abstract partner endpoints (e.g., "System Urgent Care",
"Access Center Callback"), not specific provider locations.

## Database Schema

### Core Tables

| Table | Purpose |
|-------|---------|
| `tenants` | Health system organizations |
| `tenant_modules` | Feature toggles per tenant |
| `destinations` | Abstract partner endpoints with `requires_provider_selection` flag |
| `providers` | Healthcare providers for appointment-based destinations |
| `zip_coverage` | ZIP → destination availability mapping |
| `bucket_rules` | Tenant-wide routing preferences per symptom bucket |
| `routing_policies` | Tenant-level fallback chains + safety interrupt config |
| `audit_events` | Immutable configuration change log |

### Data Model Clarifications

- **Destinations are abstract:** "System Urgent Care", "Access Center Callback" - not specific providers
- **Bucket rules are tenant-wide:** Preferences apply across all ZIPs unless `zip_overrides` specified
- **ZIP coverage is the availability map:** Determines which destinations CAN serve a ZIP
- **Providers are for presentation only:** Providers are NOT used in routing logic; they're fetched after routing for display
- **No emergency routing:** ED service line exists for schema completeness but is never routed to

### Provider Selection Model

Destinations have a `requires_provider_selection` boolean flag:

| Service Type | `requires_provider_selection` | Presentation |
|--------------|-------------------------------|--------------|
| Urgent Care, Access Center | `false` | Facility info only |
| Primary Care, Specialty, Behavioral Health | `true` | Show list of providers |

**Important:** Routing returns destinations. Providers are fetched separately for presentation.

### Tenant Isolation

All tables are tenant-scoped via `tenant_id`. Two layers of protection:

1. **Application Layer**: All queries include `tenant_id` filter
2. **Database Layer**: Row-Level Security (RLS) as defense-in-depth

#### RLS Mechanism

RLS policies filter rows based on a session variable. **Every request must set the tenant context:**

```typescript
// At start of each request (after resolving tenant from subdomain/JWT)
await db.execute(sql`SET LOCAL app.current_tenant_id = '${tenantId}'`);

// Or use the helper:
import { setTenantContext } from '@openscope/db';
await setTenantContext(db, tenantId);
```

**Note:** `SET LOCAL` scopes to the current transaction. Without this, RLS is bypassed
and queries return no rows (fail-safe, not fail-open).

To enable RLS (run as superuser, one-time):
```sql
\i packages/db/drizzle/0001_enable_rls.sql
```

The `app_user` role is created for application connections. The migration user
(superuser) bypasses RLS for migrations only.

## Admin Dashboard Pages

| Page | URL | Purpose |
|------|-----|---------|
| Dashboard | `/` | Overview stats |
| Tenants | `/tenants` | Manage health systems |
| Modules | `/modules` | Toggle features per tenant |
| Destinations | `/destinations` | Partner care endpoints (with `requires_provider_selection` toggle) |
| Providers | `/providers` | Healthcare providers for appointment-based destinations |
| ZIP Coverage | `/zip-coverage` | ZIP → destination mapping |
| Bucket Routing | `/bucket-routing` | Symptom bucket preferences |
| Simulation | `/simulation` | Test routing configuration (shows safety interrupt if triggered) |
| Audit Log | `/audit` | Configuration change history |

## Symptom Buckets (13)

| Bucket | Key |
|--------|-----|
| Respiratory | `respiratory` |
| Gastrointestinal | `gastrointestinal` |
| Cardiac / Chest | `cardiac` |
| Neurological | `neurological` |
| Musculoskeletal | `musculoskeletal` |
| Skin / Dermatological | `dermatological` |
| Genitourinary | `genitourinary` |
| Mental Health | `mental_health` |
| Eye, Ear, Nose & Throat | `eye_ear_nose_throat` |
| Endocrine / Metabolic | `endocrine` |
| Hematologic | `hematologic` |
| Infectious Disease | `infectious` |
| General Wellness | `general_wellness` |

## Service Lines

| Service Line | Key | Used in Routing? |
|--------------|-----|------------------|
| Emergency Department | `emergency` | ❌ NO - Safety interrupt only |
| Urgent Care | `urgent_care` | ✅ Yes |
| Primary Care | `primary_care` | ✅ Yes |
| Access Center / Nurse Line | `access_center` | ✅ Yes |
| Specialty Care | `specialty` | ✅ Yes |
| Behavioral Health | `behavioral_health` | ✅ Yes |
| Telehealth | `telehealth` | ✅ Yes |

**Note:** Emergency Department exists as a service line type for schema completeness,
but routing NEVER directs users to ED. If emergency is detected, we show a safety
message and stop.

## Security & Compliance

### HIPAA Considerations

- ❌ No PHI stored in routing tables
- ❌ No transcripts or user content logged
- ❌ No symptoms logged (only bucket names)
- ✅ Full ZIP stored in DB (required for routing functionality)
- ✅ **Logs never include full ZIP** - masked to first 3 digits in all telemetry
- ✅ Audit trail for all configuration changes
- ✅ Tenant isolation via RLS

### Logging Discipline

```typescript
// ❌ Never log:
// - User transcripts or symptoms
// - Full ZIP codes (use maskZip() helper)
// - Phone numbers
// - Patient identifiers
// - Provider names (only IDs)

// ✅ Safe to log:
// - Request IDs
// - Tenant IDs
// - Masked ZIP prefix (e.g., "100**")
// - Bucket names (category, not symptoms)
// - Destination counts
// - Service lines matched
// - Safety interrupt trigger type

// For safety interrupts, we log:
logSafetyInterrupt(context, {
  requestId,
  tenantId,
  zipPrefix: maskZip(zip),  // "100**"
  triggerReason,            // "user_marked_emergency" | "red_flag" | "both"
  durationMs,
});
// NO symptom content, NO user input
```

## Environment Variables

### Required

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |

### Optional

| Variable | Default | Description |
|----------|---------|-------------|
| `PG_POOL_MAX` | 10 | Max pool connections |
| `PG_SSL` | true | Enable SSL |
| `ADMIN_SECRET` | - | Placeholder admin auth token |

## Provider Management

### Provider CRUD (Admin API)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/providers` | List all providers (filter by `tenant_id` or `destination_id`) |
| POST | `/api/providers` | Create provider |
| GET | `/api/providers/:id` | Get provider |
| PATCH | `/api/providers/:id` | Update provider |
| DELETE | `/api/providers/:id` | Delete provider |
| GET | `/api/destinations/:id/providers` | Get providers for destination |

### Provider Fields

| Field | Type | Description |
|-------|------|-------------|
| `display_name` | string | Provider name (e.g., "Dr. Jane Smith") |
| `credentials` | string | MD, DO, PA, NP, etc. |
| `specialty` | string | Medical specialty |
| `is_active` | boolean | Whether provider is active |
| `accepts_new_patients` | boolean | Whether accepting new patients |
| `scheduling_url` | string | Provider-specific scheduling URL (overrides destination) |
| `photo_url` | string | Optional photo URL |
| `bio` | string | Optional biography |

### Presentation Logic

1. Routing returns destinations (unchanged)
2. For each destination in the response:
   - If `requires_provider_selection = false` → Show facility info only
   - If `requires_provider_selection = true` → Fetch providers via `/destinations/:id/providers`
3. Display top N providers (default 3) that are active and accepting new patients

**Important:** Provider data is never logged beyond IDs. Audit trail captures create/update/delete actions.

## Future Extensibility

The schema supports future enhancements without refactoring:

- **Sub-bucket routing**: Use `match_tags` and `match_conditions` in bucket_rules
- **Condition-specific overrides**: Add conditions to bucket_rules
- **Custom domains**: Already supported in tenants table
- **Azure AD auth**: Replace placeholder auth with next-auth + Azure AD
- **Provider availability**: Add real-time availability integration
- **Tenant-customizable safety messages**: Via `safetyInterruptConfig` in routing_policies

## Deployment (Azure)

### Routing API
- Deploy as Azure Functions (Node.js 18+)
- Configure `DATABASE_URL` in Application Settings
- Enable managed identity for Key Vault access

### Admin Dashboard
- Deploy as Azure Static Web App or App Service
- Configure database connection in environment
- Set `ADMIN_SECRET` for initial access

---

Built for OpenScope by the Engineering Team.
