# 16 — Gmail Add-on Integration (PDF Queue)

## Goal

Keep the integration simple:
- detect PDF attachments in the opened Gmail message
- send PDF bytes to Rails
- enqueue existing `PdfProcessJob`

## Rails Setup

1. Set shared secret in environment:

```bash
GMAIL_ADDON_SHARED_SECRET=replace-with-long-random-string
```

2. Endpoint:

- `POST /api/v1/gmail_ingest`
- header: `X-Gmail-Addon-Secret`
- JSON body: `user_email`, `filename`, `pdf_base64`

If the `user_email` does not match an existing user in this app, endpoint returns `404 user_not_found`.

## Gmail Add-on Setup (Apps Script)

Files:
- `integrations/gmail-addon/Code.gs`
- `integrations/gmail-addon/appsscript.json`

1. Create a new Apps Script project.
2. Copy both files into the project.
3. Set Script Properties:
   - `PDF2SHEET_QUEUE_ENDPOINT` = `https://<your-app-domain>/api/v1/gmail_ingest`
   - `PDF2SHEET_ADDON_SECRET` = same value as `GMAIL_ADDON_SHARED_SECRET`
   - `PDF2SHEET_USER_EMAIL` = optional fallback user email (if `Session.getActiveUser()` is empty)
4. Deploy as Gmail Add-on (test deployment first).

## UI / Design

The add-on card uses the same visual direction as the app:
- product name: `PDF2Sheet`
- tagline: `PDF tables, straight into your Excel`
- brand green palette in add-on manifest (`#3D8A5A`, `#2F6A45`)

Gmail Add-ons use CardService, so exact web UI replication is not possible.

## Notes

- This integration intentionally only queues PDF processing.
- It does not start conversion/export automatically.
- For very large attachments, Apps Script payload limits may apply.
