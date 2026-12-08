-- Datos básicos que se cargan al crear una base de datos SQLite, real o demo: los tipos de pieza de una visualización
-- y los parámetros de la aplicación. Cada sentencia termina en punto y coma.

INSERT INTO visualization_piece_type (id) VALUES
	('MARKER'),
	('POLYLINE');

INSERT INTO application_parameter (type, default_value, current_value) VALUES
	('LANGUAGE', 'es-ES', 'es-ES'),
	('BIM_MODELS_DIRECTORY', 'data/models', 'data/models'),
	('SESSION_TIMEOUT_MILLISECONDS', '1800000', '1800000'),
	('BIM_MODELS_REFRESH_INTERVAL', '30000', '30000'),
	('BIM_MODEL_MAX_FILE_SIZE_MEGABYTES', '10240', '10240');
