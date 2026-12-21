<?php
// Launch from project root: php -S 127.0.0.1:8001 -t . backend/router.php
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
if ($path === '/') {
    header('Location: /frontend/', true, 302);
    return true;
}
if (str_starts_with($path, '/frontend/')) {
    $root = realpath(__DIR__ . '/../frontend');
    $target = realpath(dirname(__DIR__) . $path);
    // Allow only static files within frontend/; never expose backend/config.
    if (
        $target && $root && str_starts_with($target, $root . DIRECTORY_SEPARATOR) &&
        is_file($target) && in_array(
            strtolower(pathinfo($target, PATHINFO_EXTENSION)),
            ['html', 'css', 'js', 'svg', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'ico'],
            true
        )
    ) {
        return false; // PHP built-in server serves static files.
    }
    if ($path === '/frontend/') return false;
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Not found';
    return true;
}
if (str_starts_with($path, '/api/') || in_array($path, ['/docs', '/openapi.json'], true)) {
    $_SERVER['SCRIPT_NAME'] = '/index.php';
    $_SERVER['PHP_SELF'] = '/index.php';

    require __DIR__ . '/index.php';
    return true;
}
http_response_code(404);
header('Content-Type: application/json; charset=utf-8');
echo json_encode(['error' => 'Not found.']);
return true;
