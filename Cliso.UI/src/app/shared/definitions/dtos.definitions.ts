//#region TYPES

/** Parámetro de la aplicación tal y como lo envía el API: su tipo y sus valores, como texto. */
type ApplicationParameterDto = {
	type: string;
	default_value: string;
	value: string;
};

/** Datos que se envían al API para modificar el valor actual de un parámetro de la aplicación. */
type ApplicationParameterModificationDto = {
	value: string;
};

/** Parámetros de la aplicación tal y como los envía el API. */
type ApplicationParametersDto = {
	parameters: ApplicationParameterDto[];
};

/** Modelo BIM tal y como lo envía y lo recibe el API. Solo se usa en la capa de acceso a datos. */
type BimModelDto = {
	id: number | null;
	name: string;
	description: string;
	observations: string;
	file_name: string | null;
	creation_date: string | null;
	file_size: number | null;
};

/** Pieza de marcador de una visualización (un icono de un color, con título, en una coordenada del modelo BIM) tal y como la envía y la recibe el API. */
type BimModelVisualizationMarkerPieceDto = {
	anchor_id: number | null;
	color: string;
	description: string;
	dim_when_idle: boolean;
	highlight_on_select: boolean;
	icon: string;
	id: number | null;
	link: string;
	link_target: string;
	opacity: number;
	size: number;
	text_color: string;
	title: string;
	title_position: string;
	type: string;
	visible_through_model: boolean;
	x: number;
	y: number;
	z: number;
};

/** Pieza de multilínea de una visualización (puntos del modelo BIM unidos en orden) tal y como la envía y la recibe el API. */
type BimModelVisualizationPolylinePieceDto = {
	color: string;
	description: string;
	id: number | null;
	opacity: number;
	points: BimModelVisualizationPolylinePointDto[];
	title: string;
	type: string;
	visible_through_model: boolean;
	width: number;
};

/** Punto de una multilínea tal y como lo envía y lo recibe el API. */
type BimModelVisualizationPolylinePointDto = {
	description: string;
	name: string;
	x: number;
	y: number;
	z: number;
};

/** Datos que se envían al API para iniciar sesión. */
type LoginDto = {
	nick: string;
	password: string;
};

/** Resultado de la comprobación de salud del servidor tal y como lo envía el API: solo su código. */
type ServerHealthDto = {
	code: string;
};

/** Sesión que devuelve el API: el usuario que ha iniciado sesión, su rol y los permisos de ese rol. */
type SessionDto = {
	user_id: number;
	nick: string;
	role: string;
	permissions: string[];
};

/** Datos que se envían al API para crear un usuario, con su contraseña en texto plano. */
type UserCreationDto = {
	nick: string;
	name: string;
	surname: string;
	role: string;
	password: string;
};

/** Usuario tal y como lo envía el API. Nunca trae la contraseña. */
type UserDto = {
	id: number;
	nick: string;
	name: string;
	surname: string;
	role: string;
	active: boolean;
};

/** Datos que se envían al API para modificar un usuario. Sin contraseña (`null`), conserva la que tiene. */
type UserModificationDto = {
	nick: string;
	name: string;
	surname: string;
	role: string;
	password: string | null;
};

/** Cuerpo del rechazo (400) del API cuando la contraseña no cumple los requisitos: sus códigos. */
type PasswordRequirementsDto = {
	requirements: string[];
};

/** Visualización tal y como la envía y la recibe el API. `pieces` es `null` si no se han pedido sus piezas. */
type VisualizationDto = {
	id: number | null;
	user_id: number | null;
	bim_model_id: number;
	name: string;
	description: string;
	observations: string;
	is_public: boolean;
	pieces: VisualizationPieceDto[] | null;
};

/** Lo que tiene toda pieza de una visualización, sea del tipo que sea, tal y como la envía y la recibe el API. */
type VisualizationPieceDto = {
	id: number | null;
	type: string;
};

//#endregion TYPES

export {
	type ApplicationParameterDto,
	type ApplicationParameterModificationDto,
	type ApplicationParametersDto,
	type BimModelDto,
	type BimModelVisualizationMarkerPieceDto,
	type BimModelVisualizationPolylinePieceDto,
	type BimModelVisualizationPolylinePointDto,
	type LoginDto,
	type PasswordRequirementsDto,
	type ServerHealthDto,
	type SessionDto,
	type UserCreationDto,
	type UserDto,
	type UserModificationDto,
	type VisualizationDto,
	type VisualizationPieceDto
};
