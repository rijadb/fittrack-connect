<?php
require_once __DIR__ . '/RequestLog.php';
final class RequestLoggingMiddleware
{
    public function before(array $params): void { RequestLog::boot(); }
}
