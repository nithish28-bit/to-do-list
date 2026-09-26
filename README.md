# TaskFlow — Multi-Tenant To-Do Application

A production-ready multi-tenant task management platform built with FastAPI, React, and Supabase PostgreSQL.

## Architecture

```
┌───────────────────┐
│   React + Vite    │
│    Frontend       │
└─────────┬─────────┘
          │
     REST / HTTPS
          │
          ▼
┌───────────────────┐
│      FastAPI      │
│                   │
│ JWT Authentication│
│ RBAC              │
│ Tenant Isolation  │
│ Business Logic    │
│ REST APIs         │
└─────────┬─────────┘
          │
     SQLAlchemy
          │
          ▼
┌───────────────────┐
│ Supabase          │
│ PostgreSQL        │
│                   │
│ tenants           │
│ users             │
│ tasks             │
│ refresh_tokens    │
└───────────────────┘
```

## Tech Stack

| Layer      | Technology                                     |
|------------|------------------------------------------------|
| Frontend   | React, Vite, TypeScript, Tailwind CSS, Axios   |
| Backend    | FastAPI, SQLAlchemy 2.0, Pydantic v2, Alembic  |
| Database   | Supabase PostgreSQL, asyncpg                   |
| Auth       | JWT (python-jose), bcrypt (passlib)             |
| Testing    | pytest, pytest-asyncio, httpx                  |

## Multi-Tenancy

- **Architecture**: Shared Database + Shared Schema + `tenant_id`
- Every tenant-owned table contains a `tenant_id` column
- Tenant ID is **always** derived from the authenticated user's JWT
- The frontend **never** supplies `tenant_id`
- All queries are automatically scoped to the authenticated tenant

## Quick Start

### 1. Supabase Setup

1. Go to [supabase.com](https://supabase.com) and create a new project
2. Navigate to **Project Settings** → **Database**
3. Copy the **Connection string** (URI tab, Session Mode)
4. Replace `[YOUR-PASSWORD]` with your database password
5. Change `postgresql://` to `postgresql+asyncpg://` for the async driver

### 2. Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv venv
venv\Scripts\activate  # Windows
# source venv/bin/activate  # macOS/Linux

# Install dependencies
pip install -r requirements.txt

# Create .env file
copy .env.example .env
# Edit .env with your Supabase connection string and a secure JWT secret

# Run migrations
alembic revision --autogenerate -m "initial migration"
alembic upgrade head

# Start the server
uvicorn app.main:app --reload --port 8000
```

### 3. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start dev server
npm run dev
```

### 4. Access

- **Frontend**: http://localhost:5173
- **API Docs (Swagger)**: http://localhost:8000/docs
- **API Docs (ReDoc)**: http://localhost:8000/redoc
- **Health Check**: http://localhost:8000/health

### 5. Verify Tables in Supabase

After running migrations, go to Supabase → **Table Editor** and verify these tables exist:
- `tenants`
- `users`
- `tasks`
- `refresh_tokens`

## Environment Variables

```env
DATABASE_URL=postgresql+asyncpg://postgres:[PASSWORD]@[HOST]:5432/postgres
JWT_SECRET_KEY=your-super-secret-key-change-this-in-production
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
REFRESH_TOKEN_EXPIRE_DAYS=7
FRONTEND_URL=http://localhost:5173
ENVIRONMENT=development
```

## API Endpoints

### Authentication
| Method | Endpoint             | Description                |
|--------|----------------------|----------------------------|
| POST   | `/api/auth/register` | Register org + owner       |
| POST   | `/api/auth/login`    | Login with email + slug    |
| POST   | `/api/auth/refresh`  | Refresh access token       |
| POST   | `/api/auth/logout`   | Revoke refresh tokens      |
| GET    | `/api/auth/me`       | Get current user profile   |

### Tasks
| Method | Endpoint               | Description              |
|--------|------------------------|--------------------------|
| GET    | `/api/tasks/`          | List tasks (filtered)    |
| POST   | `/api/tasks/`          | Create task              |
| GET    | `/api/tasks/{id}`      | Get task details         |
| PUT    | `/api/tasks/{id}`      | Full update              |
| PATCH  | `/api/tasks/{id}`      | Partial update           |
| DELETE | `/api/tasks/{id}`      | Delete task              |
| GET    | `/api/tasks/stats`     | Dashboard statistics     |

### Users
| Method | Endpoint               | Description              |
|--------|------------------------|--------------------------|
| GET    | `/api/users/`          | List users (admin)       |
| POST   | `/api/users/`          | Create user (admin)      |
| GET    | `/api/users/{id}`      | Get user (admin)         |
| PATCH  | `/api/users/{id}`      | Update user (admin)      |
| DELETE | `/api/users/{id}`      | Delete user (admin)      |

### Tenant
| Method | Endpoint        | Description              |
|--------|-----------------|--------------------------|
| GET    | `/api/tenant/`  | Get tenant info          |
| PATCH  | `/api/tenant/`  | Update tenant (admin)    |

## RBAC Roles

| Permission             | OWNER | ADMIN | MEMBER |
|------------------------|-------|-------|--------|
| Manage organization    | ✅    | ✅    | ❌     |
| Manage users           | ✅    | ✅    | ❌     |
| Create admins          | ✅    | ❌    | ❌     |
| View all tenant tasks  | ✅    | ✅    | ❌     |
| Create tasks           | ✅    | ✅    | ✅     |
| Update own tasks       | ✅    | ✅    | ✅     |
| Update all tasks       | ✅    | ✅    | ❌     |
| Delete own tasks       | ✅    | ✅    | ✅     |
| Delete all tasks       | ✅    | ✅    | ❌     |

## Docker

```bash
docker-compose up --build
```

## Testing

```bash
cd backend
pytest -v
```

## Security Features

- ✅ bcrypt password hashing
- ✅ JWT access tokens (short-lived)
- ✅ Refresh token rotation (hashed storage)
- ✅ Tenant isolation on every query
- ✅ RBAC enforcement on backend
- ✅ CORS restricted to frontend origin
- ✅ Pydantic input validation
- ✅ SQLAlchemy parameterized queries
- ✅ No secrets in source code
- ✅ UUID identifiers

## License

MIT
