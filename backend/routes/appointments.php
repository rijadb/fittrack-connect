<?php
CrudRoutes::register('/api/appointments', $appointmentService, $resourcePolicy, $authMiddleware);
