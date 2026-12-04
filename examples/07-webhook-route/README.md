# 07: The webhook route

**Shows:** `exponentialWebhookRoute()` and `APIEventLike`.

```bash
npm run build && npm run examples -- 07
```

Register the route on the site:

```bash
./console exp:graphql:webhooks --add=front --url=https://front.example.com/api/revalidate \
    --events=publish,update,move,hide,reveal,trash,delete,clear --apply
```

| Status | When |
|---|---|
| 204 | verified, purged |
| 200 | the same delivery again (de-duplicated per server process) |
| 400 | not JSON, or no event (the end point must send `Payload=event`) |
| 401 | missing or bad signature, stale timestamp |
| 405 | not `POST` |
| 413 | body over `maxBodyBytes` (a current `@exponentialcms/client`) |
| 500 | your `invalidate` threw: the site retries later |
