<?php
require_once __DIR__ . '/RequestLog.php';
final class ErrorHandlingMiddleware
{
    public static function register(): void
    {
        Flight::map('error', static function (Throwable $e): void {
            RequestLog::error('Unhandled exception type=' . get_class($e));
            Flight::json(['error' => 'An unexpected error occurred.'], 500);
        });
        Flight::map('notFound', static function (): void {
            Flight::json(['error' => 'Route not found.'], 404);
        });
    }
    public function before(array $params): void { /* Central handler registered at bootstrap. */ }
}
