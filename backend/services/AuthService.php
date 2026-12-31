<?php
require_once __DIR__ . '/../middleware/JwtToken.php';
require_once __DIR__ . '/../middleware/RequestLog.php';
require_once __DIR__ . '/UserService.php';
final class AuthService
{
    public function __construct(
        private UserDao $users,
        private UserService $userService,
        private string $secret
    ) {}

    public function register(array $input): array
    {
        foreach (array_keys($input) as $key) {
            if (!in_array($key, ['name', 'email', 'password'], true)) {
                throw new ApiException(
                    'Only name, email and password are allowed at registration.'
                );
            }
        }

        $record = $this->userService->create([
            'name'     => $input['name'] ?? null,
            'email'    => $input['email'] ?? null,
            'password' => $input['password'] ?? null,
            'role'     => 'client',
        ]);

        RequestLog::info(
            'REGISTER user=' . $record['id'] . ' role=client'
        );

        return $this->credentials($record);
    }

    public function login(array $input): array
    {
        if (
            !is_string($input['email'] ?? null) ||
            !is_string($input['password'] ?? null)
        ) {
            throw new ApiException(
                'Email and password are required.'
            );
        }

        $record = $this->users->findByEmailForLogin(
            trim($input['email'])
        );

        if (
            !$record ||
            !password_verify(
                $input['password'],
                $record['password_hash']
            )
        ) {
            RequestLog::error('FAILED LOGIN invalid-credentials');

            throw new ApiException(
                'Invalid email or password.',
                401
            );
        }

        unset($record['password_hash']);

        RequestLog::info(
            'LOGIN user=' . $record['id'] .
                ' role=' . $record['role']
        );

        return $this->credentials($record);
    }

    private function credentials(array $user): array
    {
        return ['token' => JwtToken::issue($user, $this->secret), 'user' => $user];
    }
}
