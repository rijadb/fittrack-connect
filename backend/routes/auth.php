<?php
Flight::route('POST /api/auth/register', function () use ($authService) {
    ApiResponse::run(fn() => $authService->register(ApiResponse::body()), 201);
});
Flight::route('POST /api/auth/login', function () use ($authService) {
    ApiResponse::run(fn() => $authService->login(ApiResponse::body()));
});
Flight::route('GET /api/auth/me', function () {
    ApiResponse::run(fn() => Flight::get('auth.user'));
})->addMiddleware([$authMiddleware]);
