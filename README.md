# FitTrack Connect

**Personal Training & Nutrition Portal** — a responsive single-page web app where trainers design and assign workout plans, clients track metrics, and both schedule virtual training appointments.

## Features and pages

- **Login and register:** JWT-based authentication and client registration.
- **Dashboard:** training statistics, goals, assigned plans and upcoming sessions.
- **Workout plans:** create, view, edit and delete plans, assign clients and associate exercises.
- **Exercise library:** browse, search and manage exercises.
- **Progress tracker:** track weight, hydration, training and food records.
- **Appointments:** schedule and manage training sessions.
- **Nutrition explorer:** search food ingredients and retrieve nutritional information through Spoonacular.
- **User management:** account management restricted to administrators.
- **Profile:** view and manage account information.

Navigation is hash-routed (`#/dashboard`, `#/plans`, etc.) and swaps HTML view templates using browser `fetch()` without a full page reload. The frontend uses Tabler, Bootstrap Icons and custom CSS, with a responsive layout for desktop and mobile.

## Database entities and relationships

1. `users`: account information and role (`admin`, `trainer`, `client`).
2. `workout_plans`: created by a trainer and assigned to a client.
3. `exercises`: a reusable library of exercises.
4. `progress_logs`: weight, hydration, training and food records.
5. `appointments`: bookings between trainers and clients.

**Auxiliary junction table:** `plan_exercises` links exercises to workout plans and stores sets, reps, rest time and ordering.

The database contains five core entities and six tables. The schema is documented in [docs/ERD.md](docs/ERD.md) and [docs/ERD.png](docs/ERD.png).

## Database setup

The MySQL database schema and sample data are provided in `database/fittrack_connect.sql`.

1. Import the SQL file into MySQL using DBeaver or the MySQL command line.
2. Copy `backend/config/config.example.php` to `backend/config/config.php`.
3. Configure the database host, port, username, password, Spoonacular API key and JWT secret.

The application uses PDO prepared statements for database access. Common CRUD operations are implemented in `BaseDao.php`, while separate DAO classes manage the individual entities.

The `PlanExerciseDao` class manages exercise assignments to workout plans.

## Authentication and authorization

Authentication is implemented using JWT with HS256 signatures. Passwords are securely hashed using PHP password hashing functions.

Authentication middleware validates incoming tokens, while role-based authorization and resource ownership policies restrict access to protected resources.

| Role    | Permissions                                                                                     |
| ------- | ----------------------------------------------------------------------------------------------- |
| Admin   | Manage users and core entities.                                                                 |
| Trainer | Manage own workout plans, exercises and assigned client resources according to access policies. |
| Client  | View assigned plans, manage own progress and appointments, search foods and access own profile. |

Public registration creates client accounts
