# API notes

The full OpenAPI spec is served at **`/api/docs`** (Swagger UI). This
document captures the request shapes you'd actually use from `curl` or a
Postman collection.

## Auth

```bash
# register
curl -X POST http://localhost:8080/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"you@example.com","password":"Strong1pass","name":"You"}'

# login (and capture the refresh cookie)
curl -X POST http://localhost:8080/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"you@example.com","password":"Strong1pass"}' \
  -c cookies.txt

# refresh
curl -X POST http://localhost:8080/api/auth/refresh -b cookies.txt -c cookies.txt

# logout
curl -X POST http://localhost:8080/api/auth/logout -b cookies.txt
```

The login response body contains `accessToken` (a JWT). Use it as
`Authorization: Bearer <token>` on every subsequent request.

## Transactions

```bash
# list (cursor-paginated, latest first)
curl -H "Authorization: Bearer $TOKEN" \
  'http://localhost:8080/api/transactions?limit=25&type=EXPENSE&search=lunch'

# create
curl -X POST http://localhost:8080/api/transactions \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"type":"EXPENSE","amount":12.5,"categoryId":"<id>","description":"lunch","date":"2025-04-15"}'
```

## Analytics

```bash
curl -H "Authorization: Bearer $TOKEN" \
  'http://localhost:8080/api/analytics/summary?year=2025&month=4'

curl -H "Authorization: Bearer $TOKEN" \
  'http://localhost:8080/api/analytics/monthly-trend?year=2025'
```

All four analytics endpoints are cached for 15 min. The first call is
~30-60ms (depending on data volume); the second is ~3ms.

## AI chat

```bash
curl -X POST http://localhost:8080/api/ai/chat \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"message":"How much did I spend on food this month?"}'
```

`501` if the server doesn't have `GEMINI_API_KEY` set. `503` if Gemini
is unhappy. `429` after 20 requests/hour per user.

## Error shape

Every error response is the same shape:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": { "body.email": ["Invalid email"] }
  }
}
```

The codes worth knowing:

| Code                  | Status | Meaning                                              |
| --------------------- | ------ | ---------------------------------------------------- |
| `VALIDATION_ERROR`    | 400    | Zod rejected the payload (see `details`)             |
| `BAD_REQUEST`         | 400    | Domain rule violated                                 |
| `UNAUTHORIZED`        | 401    | Missing or invalid access token                      |
| `FORBIDDEN`           | 403    | Authenticated but role doesn't permit this action    |
| `NOT_FOUND`           | 404    | Resource does not exist or belongs to another user   |
| `CONFLICT`            | 409    | Unique constraint or invariant violation             |
| `RATE_LIMITED`        | 429    | Too many requests for this endpoint bucket           |
| `AI_NOT_CONFIGURED`   | 501    | The server doesn't have a Gemini key                 |
| `AI_UNAVAILABLE`      | 503    | Gemini returned a non-2xx                            |
| `AI_TIMEOUT`          | 504    | Gemini took longer than 8 seconds                    |
| `INTERNAL_ERROR`      | 500    | Unhandled — check the server logs                    |
