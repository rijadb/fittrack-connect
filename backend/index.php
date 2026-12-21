<?php
require __DIR__ . '/vendor/autoload.php';
require_once __DIR__ . '/config/Database.php';
require_once __DIR__ . '/services/ApiResponse.php';
require_once __DIR__ . '/routes/CrudRoutes.php';
require_once __DIR__ . '/middleware/JwtToken.php';
require_once __DIR__ . '/middleware/AuthMiddleware.php';
require_once __DIR__ . '/middleware/RoleMiddleware.php';
require_once __DIR__ . '/middleware/RequestLog.php';
require_once __DIR__ . '/middleware/RequestLoggingMiddleware.php';
require_once __DIR__ . '/middleware/ErrorHandlingMiddleware.php';
require_once __DIR__ . '/services/AuthService.php';
require_once __DIR__ . '/services/ResourcePolicy.php';

foreach (['User', 'WorkoutPlan', 'Exercise', 'ProgressLog', 'Appointment', 'PlanExercise'] as $name) {
    require_once __DIR__ . '/dao/' . $name . 'Dao.php';
}
foreach (['User', 'WorkoutPlan', 'Exercise', 'ProgressLog', 'Appointment', 'PlanExercise', 'Spoonacular'] as $name) {
    require_once __DIR__ . '/services/' . $name . 'Service.php';
}

Flight::set('flight.debug', false);

RequestLog::boot();
ErrorHandlingMiddleware::register();

$config = require __DIR__ . '/config/config.php';
$secret = (string)($config['jwt_secret'] ?? '');
if (strlen($secret) < 32 || str_contains($secret, 'REPLACE_WITH')) {
    RequestLog::error('Startup JWT secret is missing or too short');
    Flight::jsonHalt(['error' => 'JWT secret is not configured.'], 503);
}
try {
    $pdo = Database::connect();
} catch (Throwable $e) {
    RequestLog::error('Database initialization failed type=' . get_class($e));
    Flight::jsonHalt(['error' => 'Database connection is unavailable.'], 503);
}
$userDao = new UserDao($pdo);
$planDao = new WorkoutPlanDao($pdo);
$exerciseDao = new ExerciseDao($pdo);
$logDao = new ProgressLogDao($pdo);
$appointmentDao = new AppointmentDao($pdo);
$linkDao = new PlanExerciseDao($pdo);

$userService = new UserService($userDao);
$workoutPlanService = new WorkoutPlanService($planDao, $userDao);
$exerciseService = new ExerciseService($exerciseDao);
$progressLogService = new ProgressLogService($logDao, $userDao, $planDao, $exerciseDao);
$appointmentService = new AppointmentService($appointmentDao, $userDao);
$planExerciseService = new PlanExerciseService($linkDao, $planDao, $exerciseDao);
$spoonacularService = new SpoonacularService((string)($config['spoonacular_api_key'] ?? ''));
$authService = new AuthService($userDao, $userService, $secret);
$authMiddleware = new AuthMiddleware($userDao, $secret);
$resourcePolicy = new ResourcePolicy($planDao);

Flight::route('GET /api/health', function () {
    Flight::json(['status' => 'ok', 'application' => 'FitTrack Connect']);
});
require __DIR__ . '/routes/auth.php';
foreach (['users', 'workout_plans', 'exercises', 'progress_logs', 'appointments', 'plan_exercises', 'nutrition'] as $route) {
    require __DIR__ . '/routes/' . $route . '.php';
}
Flight::route('GET /openapi.json', function () {
    header('Content-Type: application/json; charset=utf-8');
    readfile(__DIR__ . '/docs/openapi.json');
});
Flight::route('GET /docs', function () {
    header('Content-Type: text/html; charset=utf-8');
    readfile(__DIR__ . '/docs/swagger.html');
});

Flight::start();
