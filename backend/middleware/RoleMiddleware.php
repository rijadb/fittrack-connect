<?php
require_once __DIR__ . '/RequestLog.php';
final class RoleMiddleware
{
    public function __construct(private array $roles) {}

    public function before(array $params): void
    {
        $user = Flight::get('auth.user');
        if (!$user || !in_array($user['role'] ?? '', $this->roles, true)) {
            RequestLog::error('REJECT 403 role-policy user=' . ($user['id'] ?? '-'));
            Flight::jsonHalt(['error' => 'You do not have permission for this action.'], 403);
        }
    }
}
