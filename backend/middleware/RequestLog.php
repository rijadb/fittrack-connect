<?php
final class RequestLog
{
    private static float $started;
    private static bool $booted = false;

    public static function boot(): void
    {
        if (self::$booted) return;
        self::$booted = true;
        self::$started = microtime(true);
        register_shutdown_function(static function (): void {
            $user = class_exists('Flight') ? Flight::get('auth.user') : null;
            $method = preg_replace('/[^A-Z]/', '', (string)($_SERVER['REQUEST_METHOD'] ?? 'CLI'));
            $path = parse_url((string)($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH) ?: '/';
            $path = substr(preg_replace('/[^a-zA-Z0-9_\/.:-]/', '_', $path), 0, 200);
            $status = http_response_code();
            $status = is_int($status) && $status >= 100 ? $status : 200;
            $duration = (int)round((microtime(true) - self::$started) * 1000);
            self::info(sprintf('%s %s %d user=%s role=%s %dms', $method, $path, $status,
                $user['id'] ?? '-', $user['role'] ?? '-', $duration));
            $fatal = error_get_last();
            if ($fatal && in_array($fatal['type'], [E_ERROR, E_PARSE, E_COMPILE_ERROR, E_CORE_ERROR], true)) {
                self::error('Fatal PHP error type=' . $fatal['type']);
            }
        });
    }

    public static function info(string $message): void { self::write('info', $message); }
    public static function error(string $message): void { self::write('error', $message); }

    private static function write(string $level, string $message): void
    {
        $directory = __DIR__ . '/../logs';
        if (!is_dir($directory)) @mkdir($directory, 0755, true);
        $message = str_replace(["\r", "\n"], ' ', $message);
        @error_log(sprintf("[%s] %s %s\n", date('Y-m-d H:i:s'), strtoupper($level), $message),
            3, $directory . '/' . $level . '.log');
    }
}
