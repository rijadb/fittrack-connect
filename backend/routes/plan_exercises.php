<?php
$authLink = [new RequestLoggingMiddleware(), new ErrorHandlingMiddleware(), $authMiddleware];
$writeLink = [
    new RequestLoggingMiddleware(),
    new ErrorHandlingMiddleware(),
    $authMiddleware,
    new RoleMiddleware(['admin', 'trainer'])
];
Flight::route('GET /api/workout-plans/@id/exercises', function ($id) use ($planExerciseService, $resourcePolicy) {
    ApiResponse::run(function () use ($id, $planExerciseService, $resourcePolicy) {
        $planId = ApiResponse::positiveId((string)$id);
        $resourcePolicy->link($planId, false);
        return $planExerciseService->list($planId);
    });
})->addMiddleware($authLink);
Flight::route('POST /api/workout-plans/@id/exercises/@exerciseId', function ($id, $exerciseId) use ($planExerciseService, $resourcePolicy) {
    ApiResponse::run(function () use ($id, $exerciseId, $planExerciseService, $resourcePolicy) {
        $planId = ApiResponse::positiveId((string)$id);
        $resourcePolicy->link($planId, true);
        return $planExerciseService->attach($planId, ApiResponse::positiveId((string)$exerciseId), ApiResponse::body());
    }, 201);
})->addMiddleware($writeLink);
Flight::route('PUT|PATCH /api/workout-plans/@id/exercises/@exerciseId', function ($id, $exerciseId) use ($planExerciseService, $resourcePolicy) {
    ApiResponse::run(function () use ($id, $exerciseId, $planExerciseService, $resourcePolicy) {
        $planId = ApiResponse::positiveId((string)$id);
        $resourcePolicy->link($planId, true);
        return $planExerciseService->update($planId, ApiResponse::positiveId((string)$exerciseId), ApiResponse::body());
    });
})->addMiddleware($writeLink);
Flight::route('DELETE /api/workout-plans/@id/exercises/@exerciseId', function ($id, $exerciseId) use ($planExerciseService, $resourcePolicy) {
    ApiResponse::run(function () use ($id, $exerciseId, $planExerciseService, $resourcePolicy) {
        $planId = ApiResponse::positiveId((string)$id);
        $resourcePolicy->link($planId, true);
        return $planExerciseService->detach($planId, ApiResponse::positiveId((string)$exerciseId));
    });
})->addMiddleware($writeLink);
