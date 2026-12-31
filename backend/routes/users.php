<?php
// Directory is available to authenticated users; no emails/password hashes exposed.
Flight::route('GET /api/users/directory', function () use ($userDao) {
    ApiResponse::run(static function () use ($userDao): array {
        return array_map(static fn($user) => [
            'id' => $user['id'],
            'name' => $user['name'],
            'role' => $user['role']
        ], $userDao->findAll());
    });
})->addMiddleware([$authMiddleware]);
CrudRoutes::register('/api/users', $userService, $resourcePolicy, $authMiddleware);
