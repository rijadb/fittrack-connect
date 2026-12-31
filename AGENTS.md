# AI Coding Assistant Context — FitTrack Connect

This file describes the project's architecture and development conventions.

## Product and purpose

FitTrack Connect is a client–trainer personal training portal with five core entities: users, workout_plans, exercises, progress_logs, appointments. A plan_exercises junction table links workout plans and exercises. Spoonacular integration provides food lookup and nutritional information for nutrition tracking.

## Technology stack

- Frontend: pure HTML5, CSS3, vanilla JavaScript, Tabler / Bootstrap 5 components; responsive SPA.
- Backend: pure PHP 8+ using FlightPHP for REST routes.
- Data: MySQL with PHP PDO prepared statements for all SQL calls.
- API: REST JSON, JWT authentication, role-based authorization, OpenAPI / Swagger documentation.
- No PHP markup mixed into frontend HTML; no database calls in views.

## Architecture boundaries

1. `frontend/views/*.html` contain structure only. `frontend/js/app.js` handles view navigation and user interactions, while `frontend/js/api.js` handles backend AJAX requests.
   The frontend follows an MVC-style separation:
   `frontend/views/*.html` contain HTML templates,
   `frontend/js/app.js` handles navigation, rendering and
   user interactions, while `frontend/js/api.js` centralizes
   backend API requests.

2. `backend/routes/` defines endpoints, reads requests, calls services, and returns JSON.
3. `backend/services/` handles validation, permissions/business logic and database access through DAO classes. External API logic belongs in a dedicated service.
4. `backend/config/Database.php` creates the PDO connection.
   `backend/dao/BaseDao.php` provides reusable CRUD methods.
   Entity DAO classes handle database operations using prepared statements.
5. `backend/middleware/` houses reusable JWT authentication, role authorization, request logging and error handling. Never copy checks into every route.
6. `backend/config/config.php`, `.env` and `backend/logs/*.log` are **not committed**. Only `config.example.php` is committed.

## Naming and design conventions

- Database tables/columns: snake_case, plural table names (`workout_plans`, `progress_logs`).
- PHP class names: PascalCase (`WorkoutPlanService`, `WorkoutPlanDao`).
- PHP methods/JS functions: camelCase (`getById`, `renderPlans`).
- REST endpoints: plural nouns (`/api/workout_plans`, `/api/progress_logs`).
- JS view templates: short lowercase names (`plans.html`, `progress.html`).
- Consistent UX: dark navy sidebar, lime accent, accessible labels, responsive content, clear empty/error states.
- Return appropriate HTTP codes (200, 201, 400, 401, 403, 404, 500), no credentials or internal error traces in responses.

## Development guidelines

- Keep frontend and backend code separate.
- Use reusable functions and components where possible.
- Follow the REST API architecture.
- Store sensitive configuration outside the repository.
- Enforce role-based permissions and resource ownership on the backend.
- Update documentation when important changes are made.
- Keep the code organized and easy to maintain.

## Current implementation status

- The MySQL database contains five core entities and the
  `plan_exercises` junction table.
- Reusable PDO DAOs are implemented in `backend/dao/`.
- FlightPHP REST routes are defined in `backend/routes/`.
- Business logic and server-side validation are implemented
  in `backend/services/`.
- JWT authentication, role-based authorization, resource
  ownership checks, logging and error handling are implemented.
- The frontend uses a hash-based SPA with HTML view templates.
- `frontend/js/app.js` handles navigation, rendering and
  user interactions.
- `frontend/js/api.js` centralizes backend API requests.
- Client-side form validation and server-side input validation
  are implemented.
- Spoonacular integration provides ingredient search and
  nutrition information through the backend.
- API documentation is available through Swagger UI at `/docs`
  and the OpenAPI specification at `/openapi.json`.
- The application is deployed on InfinityFree.

## Deployment

- Live application:
  https://fittrackconnect.infinityfreeapp.com/
- Swagger documentation:
  https://fittrackconnect.infinityfreeapp.com/docs
- Production database credentials, JWT secret and external
  API keys are stored in a private configuration file.
- Never commit secrets, local configuration files or logs.
- The backend directory is protected against direct HTTP
  access on the production server.

## Maintenance guidelines

- Keep the existing frontend and backend architecture.
- Use `frontend/js/api.js` for backend HTTP requests.
- Validate incoming data in backend services.
- Enforce permissions on the server, not only in the UI.
- Use prepared statements for database operations.
- Keep API documentation aligned with implemented endpoints.
- Do not expose credentials or detailed server errors.
