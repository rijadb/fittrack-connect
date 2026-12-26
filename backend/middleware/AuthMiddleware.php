<?php
require_once __DIR__ . '/JwtToken.php';
require_once __DIR__ . '/RequestLog.php';
require_once __DIR__ . '/../dao/UserDao.php';
final class AuthMiddleware
{
    public function __construct(private UserDao $users, private string $secret) {}

    public function before(array $params): void
    {
        $header = (string)($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
        if ($header === '' && function_exists('getallheaders')) {
            foreach (getallheaders() as $key => $value) {
                if (strcasecmp($key, 'authorization') === 0) {
                    $header = (string)$value;
                    break;
                }
            }
        }
        if (!preg_match('/^Bearer ([A-Za-z0-9_.-]+)$/D', $header, $matches)) {
            $this->reject();
        }
        try {
            $payload = JwtToken::verify($matches[1], $this->secret);
            $user = $this->users->findById((int)$payload['sub']);
            if (!$user) $this->reject();
            Flight::set('auth.user', $user); // Fresh role from DB; never trust role in token.
        } catch (Throwable $error) {
            $this->reject();
        }
    }

    private function reject(): never
    {
        RequestLog::error('REJECT 401 invalid-or-missing-token');
        Flight::jsonHalt(['error' => 'Authentication required. Please sign in again.'], 401);
        exit;
    }
}
