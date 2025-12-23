# Voice Orchestrator (Azure Functions)

### What’s implemented (minimal ACS “hello world”)

- **`POST /api/acs/incoming-call`**: Handles Event Grid validation + answers real ACS incoming PSTN calls via Call Automation, pointing ACS to our callback URL.
- **`POST /api/acs/callback`**: Receives Call Automation events and, on **CallConnected**, plays a short greeting using **ACS built-in text-to-speech**.
- **`GET /api/acs/greeting.wav`**: Public WAV file endpoint used for greeting playback (works without ACS Cognitive Services config).

### Environment variables (set in Azure Function App Configuration)

- **`ACS_CONNECTION_STRING`**
- **`VOICE_ORCHESTRATOR_BASE_URL`** (example format: `https://<your-app>.azurewebsites.net`)
  - Fallback supported: **`CALLBACK_BASE_URL`**

Notes:
- Existing `/api/tts` still uses **`SPEECH_KEY`** and **`SPEECH_REGION`** (unchanged).

### How to test

#### 1) Local: Event Grid validation handshake (curl)

```bash
curl -i -X POST "http://localhost:7071/api/acs/incoming-call" \
  -H "Content-Type: application/json" \
  -d '[{"eventType":"Microsoft.EventGrid.SubscriptionValidationEvent","data":{"validationCode":"12345"}}]'
```

Expected response body:

```json
{"validationResponse":"12345"}
```

#### 2) Local: basic callback smoke test (curl)

This won’t play audio locally (no real call), but verifies the endpoint and logging.

```bash
curl -i -X POST "http://localhost:7071/api/acs/callback" \
  -H "Content-Type: application/json" \
  -d '[{"eventType":"Microsoft.Communication.CallConnected","data":{"callConnectionId":"test"}}]'
```

#### 3) Azure: end-to-end manual test

- Set the env vars above in your Azure Function App.
- Ensure your Event Grid subscription is pointing to:
  - **`/api/acs/incoming-call`** for ACS Incoming Call events
- Make sure your function app URL is publicly reachable and matches **`VOICE_ORCHESTRATOR_BASE_URL`**.
- Call the ACS phone number (toll-free) and confirm:
  - the call is answered
  - you hear the short greeting

#### Extra: test greeting WAV endpoint

```bash
curl -i "http://localhost:7071/api/acs/greeting.wav" --output greeting.wav
```


