# Deployment Guide

## Neon Project Setup

1. **Create Neon project**
   ```bash
   neon projects create twiggy-genie
   ```
   Note the project ID from the Neon console.

2. **Set up DATABASE_URL**
   ```bash
   neon databases create twiggy_genie
   ```
   The DATABASE_URL will be formatted as:
   ```
   postgres://<user>:<password>@<host>:5432/<database>?sslmode=require
   ```
   
3. **Apply migrations**
   ```bash
   npx drizzle-king push  # or your migration tool
   ```
   
4. **Verify connection**
   ```bash
   psql "$DATABASE_URL" -c "\dt"
   ```

## Vercel Deployment

1. **Link Vercel to GitHub**
   - Connect your GitHub repository to Vercel
   - Enable the `twiggy-genie` project

2. **Set Environment Variables** (in Vercel Dashboard → Settings → Environment Variables)

   Every variable name listed below must be set:

   | Variable Name | Description | Example Value |
   |---|---|---|
   | `DATABASE_URL` | Neon PostgreSQL connection string | `postgres://<user>:<password>@<host>:5432/<db>?sslmode=require` |
   | `GOOGLE_GENERATIVE_AI_API_KEY` | Google AI Studio API key | `AIza...` (from Google AI Studio) |
   | `AUTH_SECRET` | Secret key for NextAuth.js | `generate-a-long-random-string` |
   | `NEXT_PUBLIC_APP_URL` | Application URL | `https://twiggy-genie.vercel.app` |

2. **Deploy**
   ```bash
   vercel --prod
   ```
   
3. **Verify deployment**
   - Visit the Vercel preview/production URL
   - Confirm `/` loads (200, Twiggy Genie landing)
   - Test `POST /api/eval/token` with `{"action":"generate","diet":"veg","city":"Mumbai"}` → returns `{ token: "tgy_..." }` (200)
   - Confirm `POST /mcp` with `Authorization: Bearer <token>` → returns tool definitions (200)
   - Test `POST /mcp` with `Authorization: Bearer <token>` → tool execution works (200)

## Neon Seed Command

1. **Create the seed database**
   ```bash
   psql "$DATABASE_URL" -c "
     CREATE TABLE users (
       id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
       email TEXT NOT NULL,
       diet TEXT NOT NULL DEFAULT 'veg',
       allergens TEXT[] DEFAULT '{}',
       city TEXT NOT NULL DEFAULT 'Mumbai'
     );
     
     CREATE TABLE api_tokens (
       id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
       user_id UUID REFERENCES users(id),
       token_hash VARCHAR(255) NOT NULL,
       prefix VARCHAR(50) DEFAULT 'tgy_' NOT NULL,
       created_at TIMESTAMP DEFAULT NOW(),
       last_used_at TIMESTAMP
     );
     
     CREATE TABLE api_tokens (
       id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
       user_id UUID REFERENCES users(id),
       token_hash VARCHAR(255) NOT NULL,
       prefix VARCHAR(50) DEFAULT 'tgy_' NOT NULL,
       created_at TIMESTAMP DEFAULT NOW(),
       last_used_at TIMESTAMP
     );
   "
   ```

2. **Create admin user**
   ```bash
   psql "$DATABASE_URL" -c "
     INSERT INTO users (id, email, diet, allergens, city)
     VALUES (gen_random_uuid(), 'admin@twiggy.genie', 'veg', '{}', 'Mumbai');
   "
   ```

3. **Generate initial auth tokens**
   ```bash
   psql "$DATABASE_URL" -c "
     INSERT INTO api_tokens (user_id, token_hash, prefix)
     VALUES ((SELECT id FROM users WHERE email = 'admin@twiggy.genie'),
             encode(digest('twiggy-genie-secret-' || random()::text, 'sha256'), 'hex'),
             'tgy_');
   "
   ```

## Production Smoke-Test Curls

Run these curls against your deployed Vercel URL:

```bash
# 1. Landing page
curl -s -o /dev/null -w "%{http_code}" https://your-app.vercel.app/
# Expected: 200

# 2. Eval token
curl -s -X POST -H "Content-Type: application/json" -d '{"action":"generate","diet":"veg","city":"Mumbai"}' \
  https://your-app.vercel.app/api/eval/token
# Expected: {"token":"tgy_..."} with HTTP 200

# 3. MCP tool list
curl -s -X POST -H "Content-Type: application/json" -H "Authorization: Bearer <token-from-step-2>" \
  -d '{"toolName":"list_tools","args":{}}' http://localhost:3000/mcp | python3 -c "import sys,json; d=json.load(sys.stdin); print('tools:', len(d.get('tools',[])))"
# Expected: 11 tools

# 4. MCP tool call (search_restaurants)
curl -s -X POST -H "Content-Type: application/json" -H "Authorization: Bearer <token>" \
  -d '{"toolName":"search_restaurants","args":{"city":"Mumbai"}}' http://localhost:3000/mcp | python3 -c "import sys,json; d=json.load(sys.stdin); print('results:', d.get('results',[]).__len__())"
# Expected: results array

# 5. Auth check (no token)
curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/mcp
# Expected: 401

# 6. Auth check (with token)
curl -s -o /dev/null -w "%{http_code}" -H "Authorization: Bearer <token>" http://localhost:3000/mcp
# Expected: 200
```

## Git Status & Build Verification

Before deploying, verify:

```bash
# 1. Build exits 0
npm run build
# Must output: EXIT_CODE=0 with full route table

# 2. Tests pass
npm test
# Must output: 29 tests passed

# 3. Git status is clean (only expected files)
git status
# Expected: no unexpected modifications

# 4. .env is untracked
git ls-files .env
# Expected: nothing (returns empty)

# 5. TypeScript check
npx tsc --noEmit --skipLibCheck
# Must output: no errors (production code only)
```

## Quick Reference Commands

```bash
# Build
npm run build

# Test
npm test

# Start dev
npm run dev

# Start prod
npm run start

# Deploy
vercel --prod
```
