<?php

/** Minimal, strict HS256 JWT issuer/verifier for this first-party application. */
final class JwtToken
{
    private static function b64(string $value): string
    {
        return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
    }

    private static function unb64(string $value): string
    {
        if ($value === '' || !preg_match('/^[A-Za-z0-9_-]+$/D', $value)) {
            throw new RuntimeException('Invalid JWT segment.');
        }
        $decoded = base64_decode(strtr($value, '-_', '+/'), true);
        if ($decoded === false || self::b64($decoded) !== $value) {
            throw new RuntimeException('Invalid JWT encoding.');
        }
        return $decoded;
    }

    public static function issue(array $user, string $secret): string
    {
        self::checkSecret($secret);

        $now = time();

        $header = self::b64(
            json_encode(
                ['alg' => 'HS256', 'typ' => 'JWT'],
                JSON_THROW_ON_ERROR
            )
        );

        $payload = self::b64(
            json_encode([
                'iss' => 'fittrack-connect',
                'sub' => (string) $user['id'],
                'iat' => $now,
                'exp' => $now + 8 * 3600,
            ], JSON_THROW_ON_ERROR)
        );

        $message = $header . '.' . $payload;

        return $message . '.' . self::b64(
            hash_hmac('sha256', $message, $secret, true)
        );
    }

    public static function verify(string $token, string $secret): array
    {
        self::checkSecret($secret);
        $segments = explode('.', $token);
        if (count($segments) !== 3) throw new RuntimeException('Invalid JWT.');
        [$encodedHeader, $encodedPayload, $signature] = $segments;
        $message = $encodedHeader . '.' . $encodedPayload;
        $expected = self::b64(hash_hmac('sha256', $message, $secret, true));
        if (!hash_equals($expected, $signature)) throw new RuntimeException('Invalid signature.');
        $header = json_decode(self::unb64($encodedHeader), true, 16, JSON_THROW_ON_ERROR);
        $payload = json_decode(self::unb64($encodedPayload), true, 16, JSON_THROW_ON_ERROR);
        if (
            !is_array($header) || ($header['alg'] ?? '') !== 'HS256' ||
            ($header['typ'] ?? '') !== 'JWT' || !is_array($payload) ||
            ($payload['iss'] ?? '') !== 'fittrack-connect' ||
            !isset($payload['sub'], $payload['iat'], $payload['exp']) ||
            !is_string($payload['sub']) || !ctype_digit($payload['sub']) || (int)$payload['sub'] < 1 ||
            !is_int($payload['iat']) || !is_int($payload['exp']) ||
            $payload['iat'] > time() + 60 || $payload['exp'] <= time() ||
            $payload['exp'] <= $payload['iat']
        ) {
            throw new RuntimeException('Invalid or expired JWT.');
        }
        return $payload;
    }

    private static function checkSecret(string $secret): void
    {
        if (strlen($secret) < 32 || str_contains($secret, 'REPLACE_WITH')) {
            throw new RuntimeException('JWT secret must be configured (32+ characters).');
        }
    }
}
