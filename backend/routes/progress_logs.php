<?php
CrudRoutes::register('/api/progress_logs', $progressLogService, $resourcePolicy, $authMiddleware);
