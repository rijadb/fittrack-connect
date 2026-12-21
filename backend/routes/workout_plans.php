<?php
CrudRoutes::register('/api/workout_plans', $workoutPlanService, $resourcePolicy, $authMiddleware);
