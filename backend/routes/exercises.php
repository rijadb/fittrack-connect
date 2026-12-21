<?php
CrudRoutes::register('/api/exercises', $exerciseService, $resourcePolicy, $authMiddleware);
