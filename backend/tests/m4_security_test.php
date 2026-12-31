<?php
require __DIR__ . '/../middleware/JwtToken.php';
require __DIR__ . '/../services/ResourcePolicy.php';

function must(bool $condition, string $message): void
{
    if (!$condition) {
        fwrite(STDERR, "FAIL: {$message}\n");
        exit(1);
    }
}
$secret = bin2hex(random_bytes(32));
$token = JwtToken::issue(['id' => 7, 'role' => 'client'], $secret);
$payload = JwtToken::verify($token, $secret);
must($payload['sub'] === '7' && $payload['iss'] === 'fittrack-connect', 'JWT claims');
foreach ([$token . 'x', substr($token, 0, -2) . 'zz'] as $tampered) {
    try {
        JwtToken::verify($tampered, $secret);
        must(false, 'tamper accepted');
    } catch (RuntimeException | JsonException $e) { /* expected */
    }
}
try {
    JwtToken::verify($token, bin2hex(random_bytes(32)));
    must(false, 'other secret accepted');
} catch (RuntimeException $e) { /* expected */
}
try {
    JwtToken::issue(['id' => 1], 'short');
    must(false, 'short secret accepted');
} catch (RuntimeException $e) { /* expected */
}

// Class-based policy tests without a database connection.
class Flight
{
    private static array $storage = [];
    public static function set(string $key, mixed $value): void
    {
        self::$storage[$key] = $value;
    }
    public static function get(string $key)
    {
        return self::$storage[$key] ?? null;
    }
}
class FakePlanDao extends WorkoutPlanDao
{
    public function __construct() {}
    public function findAll(): array
    {
        return [
            ['id' => 10, 'trainer_id' => 2, 'client_id' => 1],
            ['id' => 11, 'trainer_id' => 3, 'client_id' => 4],
        ];
    }
}
$policy = new ResourcePolicy(new FakePlanDao());
Flight::set('auth.user', ['id' => 1, 'role' => 'client']);
$visible = $policy->visible('workout_plans', (new FakePlanDao())->findAll());
must(count($visible) === 1 && $visible[0]['id'] === 10, 'client list scoped to assigned plans');
try {
    $policy->write('workout_plans', null, ['trainer_id' => 1]);
    must(false, 'client created plan');
} catch (ApiException $e) {
    must($e->status() === 403, 'client write forbidden');
}
Flight::set('auth.user', ['id' => 2, 'role' => 'trainer']);
$policy->write('workout_plans', ['id' => 10, 'trainer_id' => 2, 'client_id' => 1], ['title' => 'Changed']);
try {
    $policy->write('workout_plans', ['id' => 11, 'trainer_id' => 3, 'client_id' => 4]);
    must(false, 'trainer altered other plan');
} catch (ApiException $e) {
    must($e->status() === 403, 'ownership denied');
}
try {
    $policy->write('workout_plans', ['id' => 10, 'trainer_id' => 2, 'client_id' => 1], ['client_id' => 4]);
    must(false, 'reassign allowed');
} catch (ApiException $e) {
    must($e->status() === 403, 'reassignment forbidden');
}
Flight::set('auth.user', ['id' => 6, 'role' => 'admin']);
$policy->write('workout_plans', ['id' => 11, 'trainer_id' => 3, 'client_id' => 4]);
must(count($policy->visible('workout_plans', (new FakePlanDao())->findAll())) === 2, 'admin sees all');
echo "PASS: HS256 JWT signatures and role/ownership policy checks.\n";
