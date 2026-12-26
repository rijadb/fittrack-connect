<?php
require_once __DIR__ . '/../services/ApiResponse.php';
require_once __DIR__ . '/../services/CrudService.php';
require_once __DIR__ . '/../services/ResourcePolicy.php';
require_once __DIR__ . '/../middleware/RoleMiddleware.php';
require_once __DIR__ . '/../middleware/RequestLoggingMiddleware.php';
require_once __DIR__ . '/../middleware/ErrorHandlingMiddleware.php';

class CrudRoutes
{
    public static function register(
        string $path,
        CrudService $service,
        ResourcePolicy $policy,
        AuthMiddleware $auth
    ): void {
        $entity = basename($path);
        $access = static fn(array $roles) => [
            new RequestLoggingMiddleware(),
            new ErrorHandlingMiddleware(),
            $auth,
            new RoleMiddleware($roles)
        ];
        $all = ['admin', 'trainer', 'client'];
        $listRoles = $entity === 'users' ? ['admin'] : $all;
        $writeRoles = match ($entity) {
            'users' => ['admin'],
            'exercises', 'workout_plans' => ['admin', 'trainer'],
            'progress_logs' => ['admin', 'client'],
            default => $all,
        };

        Flight::route('GET ' . $path, function () use ($service, $policy, $entity) {
            ApiResponse::run(fn() => $policy->visible($entity, $service->list()));
        })->addMiddleware($access($listRoles));

        Flight::route('GET ' . $path . '/@id', function ($id) use ($service, $policy, $entity) {
            ApiResponse::run(function () use ($service, $policy, $entity, $id) {
                $record = $service->get(ApiResponse::positiveId((string)$id));
                $policy->read($entity, $record);
                return $record;
            });
        })->addMiddleware($access($all));

        Flight::route('POST ' . $path, function () use ($service, $policy, $entity) {
            ApiResponse::run(function () use ($service, $policy, $entity) {
                $input = ApiResponse::body();
                $policy->write($entity, null, $input);
                return $service->create($input);
            }, 201);
        })->addMiddleware($access($writeRoles));

        Flight::route('PUT|PATCH ' . $path . '/@id', function ($id) use ($service, $policy, $entity) {
            ApiResponse::run(function () use ($service, $policy, $entity, $id) {
                $id = ApiResponse::positiveId((string)$id);
                $existing = $service->get($id);
                $input = ApiResponse::body();
                $policy->write($entity, $existing, $input);
                return $service->update($id, $input);
            });
        })->addMiddleware($access($entity === 'users' ? $all : $writeRoles));

        Flight::route('DELETE ' . $path . '/@id', function ($id) use ($service, $policy, $entity) {
            ApiResponse::run(function () use ($service, $policy, $entity, $id) {
                $id = ApiResponse::positiveId((string)$id);
                $existing = $service->get($id);
                $policy->write($entity, $existing);
                return $service->delete($id);
            });
        })->addMiddleware($access($writeRoles));
    }
}
