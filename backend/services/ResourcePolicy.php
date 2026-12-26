<?php
require_once __DIR__ . '/ApiException.php';
require_once __DIR__ . '/../dao/WorkoutPlanDao.php';
/** Reusable, server-side ownership enforcement (UI visibility is not security). */
final class ResourcePolicy
{
    public function __construct(private WorkoutPlanDao $plans) {}
    private function user(): array
    {
        return Flight::get('auth.user') ?? [];
    }
    private function id(): int
    {
        return (int)($this->user()['id'] ?? 0);
    }
    private function role(): string
    {
        return (string)($this->user()['role'] ?? '');
    }
    private function admin(): bool
    {
        return $this->role() === 'admin';
    }
    private function denied(): never
    {
        throw new ApiException('You do not have permission for this record.', 403);
    }

    private function assignedClients(): array
    {
        $ids = [];
        foreach ($this->plans->findAll() as $plan) {
            if ((int)$plan['trainer_id'] === $this->id()) $ids[] = (int)$plan['client_id'];
        }
        return $ids;
    }

    public function visible(string $entity, array $records): array
    {
        if ($this->admin() || $entity === 'exercises') return $records;
        if ($entity === 'users') $this->denied();
        return array_values(array_filter($records, fn(array $r) => $this->canRead($entity, $r)));
    }

    public function read(string $entity, array $record): void
    {
        if (!$this->canRead($entity, $record)) $this->denied();
    }

    private function canRead(string $entity, array $r): bool
    {
        if ($this->admin() || $entity === 'exercises') return true;
        $id = $this->id();
        $role = $this->role();
        return match ($entity) {
            'users' => (int)$r['id'] === $id,
            'workout_plans' => $role === 'trainer' ? (int)$r['trainer_id'] === $id
                : (int)$r['client_id'] === $id,
            'progress_logs' => $role === 'trainer' ? in_array((int)$r['client_id'], $this->assignedClients(), true)
                : (int)$r['client_id'] === $id,
            'appointments' => ($role === 'trainer' && (int)$r['trainer_id'] === $id) ||
                ($role === 'client' && (int)$r['client_id'] === $id),
            default => false,
        };
    }

    public function write(string $entity, ?array $existing, array $input = []): void
    {
        if ($this->admin()) return;
        $id = $this->id();
        $role = $this->role();
        $allowed = match ($entity) {
            'users' => $role !== '' && $existing && (int)$existing['id'] === $id &&
                !array_key_exists('role', $input),
            'exercises' => $role === 'trainer',
            'workout_plans' => $role === 'trainer' &&
                (!$existing || (int)$existing['trainer_id'] === $id) &&
                (!array_key_exists('trainer_id', $input) || (int)$input['trainer_id'] === $id),
            'progress_logs' => $role === 'client' &&
                (!$existing || (int)$existing['client_id'] === $id) &&
                (!array_key_exists('client_id', $input) || (int)$input['client_id'] === $id),
            'appointments' => in_array($role, ['trainer', 'client'], true) &&
                (!$existing || (int)$existing[$role . '_id'] === $id) &&
                (!array_key_exists($role . '_id', $input) || (int)$input[$role . '_id'] === $id),
            default => false,
        };
        if (!$allowed) $this->denied();
        // Do not let a non-admin reassign records to another user after creation.
        if ($existing && in_array($entity, ['progress_logs', 'appointments', 'workout_plans'], true)) {
            foreach (['trainer_id', 'client_id'] as $key) {
                if (
                    isset($input[$key]) && isset($existing[$key]) &&
                    (int)$input[$key] !== (int)$existing[$key]
                ) $this->denied();
            }
        }
    }

    public function link(int $planId, bool $write): void
    {
        foreach ($this->plans->findAll() as $plan) {
            if ((int)$plan['id'] !== $planId) continue;
            if ($write) $this->write('workout_plans', $plan);
            else $this->read('workout_plans', $plan);
            return;
        }
        throw new ApiException('Workout plan not found.', 404);
    }
}
