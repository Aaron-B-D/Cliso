import math;
from typing import ClassVar;

from app.application.use_cases import UserService;
from app.domain.models import (
	BIMModelNamedPoint,
	BIMModelPoint,
	BIMModelVisualizationMarkerPiece,
	BIMModelVisualizationPolylinePiece,
	Visualization,
	VisualizationPieceAppearance,
);
from app.initializer.demo_data import DemoData;


class DemoVisualizationData:
	"""Visualizaciones de demostración, escritas como objetos de dominio.

	Clase estática: no se instancia. Los marcadores anclados llevan el identificador local de un elemento real de su modelo
	(el número de la entidad en el fichero IFC) y la coordenada de su centro, medida en el visor; por eso los datos solo
	valen para los ficheros IFC de los modelos demo tal y como están.
	"""

	# region PRIVATE CONSTANTS

	_BIM_LINK: ClassVar[str] = "https://es.wikipedia.org/wiki/Building_information_modeling";
	"""Enlace de ejemplo para los marcadores que llevan uno."""

	_IFC_LINK: ClassVar[str] = "https://www.buildingsmart.org/standards/bsi-standards/industry-foundation-classes/";
	"""Segundo enlace de ejemplo."""

	# endregion PRIVATE CONSTANTS

	# region PUBLIC STATIC METHODS

	@staticmethod
	def get_visualizations(user_ids: dict[str, int], model_ids: dict[str, int]) -> list[Visualization]:
		"""Devuelve las visualizaciones de demostración de todos los modelos BIM, sin guardar (sin `id`).

		Hay veintitrés, repartidas entre el administrador y los dos operadores (cada modelo tiene al menos tres): unas públicas
		y otras privadas, con marcadores libres y anclados, multilíneas de distinto color, grosor, opacidad y número de puntos
		(con y sin nombres, visibles o no a través del modelo) y las distintas opciones de aspecto y comportamiento.

		Las coordenadas son las del visor y salen de la geometría real de cada modelo: los marcadores van sobre elementos
		reales (puertas, ventanas, espacios, escaleras...), los recorridos pasan por las puertas y suben o bajan por las
		escaleras sin atravesar muros ni forjados (la única excepción es el tramo «Techo» de la visita guiada de la casa, que no
		tiene escalera) y los contornos (rectángulos) repasan el hueco de cada puerta o ventana, con su medida y su giro reales.

		Args:
			user_ids: Identificador de cada usuario ya guardado, por su nick.
			model_ids: Identificador de cada modelo demo ya guardado, por el nombre de su fichero.

		Returns:
			Las visualizaciones demo.
		"""
		admin = user_ids[UserService.PROTECTED_NICK];
		operator = user_ids[DemoData.OPERATOR_NICK];
		operator2 = user_ids[DemoData.OPERATOR2_NICK];

		result: list[Visualization] = [];
		result.extend(DemoVisualizationData._get_house(admin, operator, operator2, model_ids[DemoData.HOUSE_FILE]));
		result.extend(DemoVisualizationData._get_duplex(admin, operator, operator2, model_ids[DemoData.DUPLEX_FILE]));
		result.extend(DemoVisualizationData._get_hub(admin, operator, operator2, model_ids[DemoData.HUB_FILE]));
		result.extend(DemoVisualizationData._get_wellness(admin, operator, operator2, model_ids[DemoData.WELLNESS_FILE]));

		# Estas visualizaciones se guardan sin pasar por el servicio, que es quien numera las capas: se numeran aquí.
		for visualization in result:
			if visualization.pieces is not None:
				for index, piece in enumerate(visualization.pieces):
					piece.layer_order = index;
			else:
				# Sin piezas: no hay nada que numerar.
				pass;
		return result;

	# endregion PUBLIC STATIC METHODS

	# region PRIVATE STATIC METHODS

	@staticmethod
	def _get_house(admin: int, operator: int, operator2: int, model: int) -> list[Visualization]:
		"""Devuelve las visualizaciones de la casa de muestra: una vacía, un recorrido por las puertas, puntos de interés, los huecos y las plantas.

		Args:
			admin: Identificador del administrador.
			operator: Identificador del primer operador.
			operator2: Identificador del segundo operador.
			model: Identificador del modelo de la casa de muestra.

		Returns:
			Las visualizaciones de la casa.
		"""
		piece = DemoVisualizationData._marker;
		rectangle = DemoVisualizationData._rectangle;
		return [
			Visualization(
				user_id=admin, bim_model_id=model, name="Revisión de plantas",
				description="Privada y vacía: sirve para probar a añadir piezas desde cero.",
			),
			Visualization(
				user_id=admin, bim_model_id=model, name="Recorrido público", is_public=True,
				description="Entrada y puertas interiores, con una ruta que pasa por las puertas reales sin atravesar ningún muro.",
				pieces=[
					piece(
						x=0.08, y=0.01, z=-0.05, anchor_id=10993, color="#FF0000", icon="WARNING", title="Entrada",
						description="Puerta exterior doble. Aquí empieza el recorrido.",
						link=DemoVisualizationData._BIM_LINK, link_target="CURRENT_TAB", dim_when_idle=True, title_position="ABOVE",
					),
					piece(
						x=-2.21, y=0.03, z=-1.09, anchor_id=21827, color="#FFA500", icon="FLAG", title="Puerta del salón",
						description="Paso del vestíbulo al salón.", title_position="ABOVE",
					),
					piece(
						x=-2.17, y=0.03, z=-3.9, anchor_id=32626, color="#FFA500", icon="FLAG", size=0.8, title="Puerta del dormitorio",
						description="Paso del salón al dormitorio.", title_position="BELOW",
					),
					DemoVisualizationData._polyline(
						points=[
							BIMModelNamedPoint(x=0.08, y=0.01, z=-0.05, name="Entrada", description="Punto de partida de la ruta."),
							BIMModelNamedPoint(x=0.08, y=0.03, z=-1.09, name="Vestíbulo"),
							BIMModelNamedPoint(x=-2.21, y=0.03, z=-1.09, name="Puerta del salón"),
							BIMModelNamedPoint(x=-4.2, y=0.03, z=-1.09, name="Salón"),
							BIMModelNamedPoint(x=-4.2, y=0.03, z=-3.9),
							BIMModelNamedPoint(x=-2.17, y=0.03, z=-3.9, name="Puerta del dormitorio"),
							BIMModelNamedPoint(x=0.08, y=0.03, z=-3.9, name="Dormitorio", description="Final de la ruta."),
						],
						color="#FFA500", title="Ruta de acceso", width=2.0,
						description="Recorrido desde la entrada hasta el dormitorio, por el vestíbulo y el salón.",
					),
				],
			),
			Visualization(
				user_id=operator, bim_model_id=model, name="Puntos de interés", is_public=True,
				description="Tamaños, opacidades y colores de título distintos.",
				pieces=[
					piece(
						x=-6.89, y=0.21, z=-2.8, anchor_id=177, color="#00FF00", icon="INFO", size=1.5, title="Salón",
						description="Zona destacada para la visita.", link=DemoVisualizationData._IFC_LINK,
						opacity=0.8, text_color="#00FF00", title_position="RIGHT", visible_through_model=False,
					),
					piece(
						x=0.08, y=0.21, z=-3.9, anchor_id=323, color="#3B82F6", icon="CHECK", title="Dormitorio",
						description="Revisado y conforme.", highlight_on_select=True,
					),
					piece(
						x=-4.82, y=1.57, z=-2.92, anchor_id=35959, color="#A855F7", icon="PIN", size=0.8, title="Cubierta",
						description="Cubierta plana con aislamiento.", title_position="ABOVE",
					),
					DemoVisualizationData._polyline(
						points=[
							BIMModelNamedPoint(x=-6.89, y=0.21, z=-2.8, name="Salón", description="Se empieza por la zona de estar."),
							BIMModelNamedPoint(x=-4.2, y=0.03, z=-3.9),
							BIMModelNamedPoint(x=-2.17, y=0.03, z=-3.9, name="Puerta del dormitorio"),
							BIMModelNamedPoint(x=0.08, y=0.21, z=-3.9, name="Dormitorio", description="Se comprueba la carpintería."),
							BIMModelNamedPoint(x=0.08, y=1.57, z=-3.9, name="Techo", description="Único tramo que atraviesa un forjado: la casa no tiene escalera."),
							BIMModelNamedPoint(x=-4.82, y=1.57, z=-2.92, name="Cubierta", description="Se termina en la azotea."),
						],
						color="#00FF00", title="Visita guiada", width=3.0, opacity=0.9,
						description="Orden recomendado de la visita: cada punto lleva su propia nota. Pasa por la puerta del dormitorio y sube por su techo.",
					),
				],
			),
			Visualization(
				user_id=admin, bim_model_id=model, name="Puertas y ventanas", is_public=True,
				description="Contornos de colores sobre los huecos reales de la casa: puertas en marrón y ventanas en azul.",
				pieces=[
					rectangle("XY", 0.08, 0.01, -0.05, 1.86, 2.11, "#B45309", "Puerta exterior", 2.5),
					rectangle("ZY", -2.21, 0.03, -1.09, 0.88, 2.15, "#B45309", "Puerta del salón", 2.5),
					rectangle("ZY", -2.17, 0.03, -3.9, 0.88, 2.15, "#B45309", "Puerta del dormitorio", 2.5),
					rectangle("XY", 0.08, 0.46, -5.78, 1.86, 1.21, "#0EA5E9", "Ventana del dormitorio", 2.0),
					rectangle("XY", -5.04, 0.46, -5.78, 1.86, 1.21, "#0EA5E9", "Ventana del salón 1", 2.0),
					rectangle("XY", -9.04, 0.46, -5.78, 1.86, 1.21, "#0EA5E9", "Ventana del salón 2", 2.0),
					rectangle("XY", -4.44, 0.46, 0.03, 1.86, 1.21, "#0EA5E9", "Ventana del salón 3", 2.0),
					piece(
						x=0.08, y=0.46, z=-5.78, anchor_id=33350, color="#0EA5E9", icon="INFO", size=0.9, opacity=0.85,
						title="Ventana norte", description="Ventana del dormitorio de 1810 x 1210 mm, orientada al norte.", title_position="ABOVE",
					),
					piece(
						x=-4.44, y=0.46, z=0.03, anchor_id=36107, color="#38BDF8", icon="INFO", size=0.9, opacity=0.85,
						title="Ventana del salón", description="Única ventana del salón que da al sur.", title_position="BELOW",
					),
				],
			),
			Visualization(
				user_id=operator2, bim_model_id=model, name="Plantas y cubierta",
				description="Privada. Perímetro de cada estancia a nivel de suelo, de la cubierta y sus cuatro aristas.",
				pieces=[
					rectangle("XZ", -6.89, -0.99, -2.8, 9.31, 5.66, "#22C55E", "Planta del salón", 2.0),
					rectangle("XZ", 0.08, -0.99, -3.9, 4.45, 3.46, "#3B82F6", "Planta del dormitorio", 2.0),
					rectangle("XZ", 0.08, -0.99, -1.09, 4.45, 1.95, "#F59E0B", "Planta del vestíbulo", 2.0),
					rectangle("XZ", -4.82, 2.44, -2.93, 14.84, 7.29, "#EC4899", "Perímetro de la cubierta", 3.0, opacity=0.8),
					DemoVisualizationData._vertical_line(-12.24, -6.57, -1.04, 2.44, "#94A3B8", "Arista noroeste", 1.5, opacity=0.6),
					DemoVisualizationData._vertical_line(2.6, -6.57, -1.04, 2.44, "#94A3B8", "Arista noreste", 1.5, opacity=0.6),
					DemoVisualizationData._vertical_line(-12.24, 0.72, -1.04, 2.44, "#94A3B8", "Arista suroeste", 1.5, opacity=0.6),
					DemoVisualizationData._vertical_line(2.6, 0.72, -1.04, 2.44, "#94A3B8", "Arista sureste", 1.5, opacity=0.6),
					piece(
						x=0.08, y=0.21, z=-1.09, anchor_id=421, color="#F59E0B", icon="INFO", size=1.2, title="Vestíbulo",
						description="Distribuye el paso a las demás estancias.", title_position="RIGHT",
					),
				],
			),
		];

	@staticmethod
	def _get_duplex(admin: int, operator: int, operator2: int, model: int) -> list[Visualization]:
		"""Devuelve las visualizaciones del dúplex: revisión de acabados, instalaciones, memoria de calidades, notas de obra, huecos y volumen.

		Args:
			admin: Identificador del administrador.
			operator: Identificador del primer operador.
			operator2: Identificador del segundo operador.
			model: Identificador del modelo del dúplex.

		Returns:
			Las visualizaciones del dúplex.
		"""
		piece = DemoVisualizationData._marker;
		rectangle = DemoVisualizationData._rectangle;
		return [
			Visualization(
				user_id=operator, bim_model_id=model, name="Revisión de acabados",
				description="Privada. Al pulsar un marcador se resalta su elemento.",
				pieces=[
					piece(
						x=4.78, y=-1.95, z=1.09, anchor_id=514, color="#22C55E", icon="CHECK", size=0.8, opacity=0.6, title="A101",
						description="Salón de la vivienda A: conforme.", highlight_on_select=True,
					),
					piece(
						x=4.89, y=1.3, z=-2.73, anchor_id=819, color="#F59E0B", icon="WARNING", title="A201",
						description="Mancha de humedad en el techo.", highlight_on_select=True,
					),
					piece(
						x=-1.01, y=-1.95, z=-6.56, anchor_id=2108, color="#22C55E", icon="CHECK", size=0.8, opacity=0.6, title="B101",
						description="Salón de la vivienda B: conforme.", highlight_on_select=True,
					),
					piece(
						x=0.75, y=1.14, z=-3.22, anchor_id=2637, color="#EF4444", icon="WARNING", size=1.6, title="B204",
						description="Falta el rodapié del dormitorio.", highlight_on_select=True,
					),
					DemoVisualizationData._polyline(
						points=[
							BIMModelNamedPoint(x=4.78, y=-1.95, z=1.09, name="A101"),
							BIMModelNamedPoint(x=5.36, y=-2.26, z=0.17, name="Pie de la escalera A"),
							BIMModelNamedPoint(x=5.36, y=0.79, z=-3.58, name="Cabeza de la escalera A"),
							BIMModelNamedPoint(x=4.89, y=1.3, z=-2.73, name="A201"),
						],
						color="#3B82F6", title="Ronda de la vivienda A", width=2.0,
						description="De la planta baja a la alta por la escalera de la vivienda A. Se ve a través del modelo.",
					),
					DemoVisualizationData._polyline(
						points=[
							BIMModelNamedPoint(x=-1.01, y=-1.95, z=-6.56, name="B101"),
							BIMModelNamedPoint(x=-1.59, y=-2.26, z=-5.64, name="Pie de la escalera B"),
							BIMModelNamedPoint(x=-1.59, y=0.79, z=-1.89, name="Cabeza de la escalera B"),
							BIMModelNamedPoint(x=-0.07, y=0.89, z=-2.2, name="Puerta del dormitorio", description="Paso de la escalera al dormitorio B204."),
							BIMModelNamedPoint(x=0.75, y=1.14, z=-3.22, name="B204"),
						],
						color="#6366F1", title="Ronda de la vivienda B", width=2.0,
						description="De la planta baja al dormitorio B204 por la escalera y la puerta de la vivienda B.",
					),
				],
			),
			Visualization(
				user_id=admin, bim_model_id=model, name="Trazado de instalaciones", is_public=True,
				description="Solo multilíneas, sin marcadores: agua bajo la cimentación, electricidad por la escalera y una bajante exterior.",
				pieces=[
					DemoVisualizationData._polyline(
						points=[
							BIMModelNamedPoint(x=6.08, y=-4.8, z=4.54, name="Acometida", description="Entrada de agua bajo el acceso."),
							BIMModelNamedPoint(x=0.79, y=-4.8, z=4.54, name="Registro"),
							BIMModelNamedPoint(x=0.79, y=-4.8, z=-6.56, name="Colector"),
							BIMModelNamedPoint(x=-1.01, y=-4.8, z=-6.56, name="Vivienda B"),
						],
						color="#0EA5E9", title="Red de agua enterrada", width=4.0, opacity=0.85,
						description="Tubería de abastecimiento que pasa por debajo de la cimentación, desde el acceso hasta la vivienda B.",
					),
					DemoVisualizationData._polyline(
						points=[
							BIMModelNamedPoint(x=5.6, y=-1.0, z=4.54, name="Cuadro general"),
							BIMModelNamedPoint(x=5.6, y=-1.0, z=-1.0, name="Pie de la subida"),
							BIMModelNamedPoint(x=5.6, y=2.3, z=-1.0, name="Cabeza de la subida"),
							BIMModelNamedPoint(x=5.6, y=2.3, z=-2.73),
							BIMModelNamedPoint(x=4.89, y=2.3, z=-2.73, name="Dormitorio A"),
						],
						color="#FACC15", title="Línea eléctrica", width=1.5,
						description="Recorre la planta baja junto al techo, sube por la caja de la escalera y llega al dormitorio A.",
					),
					DemoVisualizationData._polyline(
						points=[
							BIMModelNamedPoint(x=6.45, y=3.0, z=-2.7, name="Remate de cubierta"),
							BIMModelNamedPoint(x=6.45, y=-3.15, z=-2.7, name="Arqueta"),
						],
						color="#64748B", title="Bajante oculta", width=3.0, opacity=0.6, visible_through_model=False,
						description="Baja por el exterior de la fachada este. Solo se ve cuando no hay elementos del modelo delante.",
					),
				],
			),
			Visualization(
				user_id=admin, bim_model_id=model, name="Memoria de calidades", is_public=True,
				description="Calidades de la vivienda A, con enlaces que se abren en una ventana nueva.",
				pieces=[
					piece(
						x=4.78, y=-1.95, z=1.09, anchor_id=514, color="#3B82F6", icon="INFO", title="Salón",
						description=(
							"Suelo de tarima flotante sobre forjado de viguetas de madera. Paredes en pintura plástica lisa y rodapié "
							"de madera. Ventanas de doble acristalamiento con carpintería de aluminio."
						),
						link=DemoVisualizationData._IFC_LINK, link_target="NEW_WINDOW",
					),
					piece(
						x=0.79, y=-1.95, z=3.36, anchor_id=67, color="#EC4899", icon="INFO", opacity=0.85, title="Cocina",
						description="Encimera y frente de gran formato.",
						link=DemoVisualizationData._BIM_LINK, link_target="NEW_WINDOW",
					),
					piece(
						x=4.89, y=1.3, z=-2.73, anchor_id=819, color="#3B82F6", icon="INFO", title="Dormitorio principal",
						description="Armario empotrado y pavimento de roble.", title_position="ABOVE",
					),
					piece(
						x=6.08, y=-2.22, z=4.54, anchor_id=6652, color="#14B8A6", icon="PIN", size=1.3, title="Acceso",
						description="Puerta de entrada de 1250 x 2010 mm.", title_position="RIGHT",
					),
				],
			),
			Visualization(
				user_id=operator2, bim_model_id=model, name="Notas de obra",
				description="Privada, con marcadores libres que no están anclados a ningún elemento.",
				pieces=[
					piece(
						x=0.8, y=-2.6, z=8.4, color="#F59E0B", icon="PIN", size=1.6, opacity=0.7, title="Acopio de material",
						description="Zona para el material de la semana que viene, sobre la losa exterior sur.",
					),
					piece(
						x=3.0, y=-2.6, z=-13.8, color="#84CC16", icon="PIN", size=0.7, title="Contenedor",
						description="Punto de recogida de escombros, sobre la losa exterior norte.", title_position="BELOW",
					),
					DemoVisualizationData._polyline(
						points=[
							BIMModelNamedPoint(x=0.8, y=-2.6, z=8.4, name="Acopio de material"),
							BIMModelNamedPoint(x=7.5, y=-2.6, z=8.4),
							BIMModelNamedPoint(x=7.5, y=-2.6, z=-13.8),
							BIMModelNamedPoint(x=3.0, y=-2.6, z=-13.8, name="Contenedor"),
						],
						color="#F59E0B", title="Recorrido de la carretilla", width=4.0, opacity=0.6,
						description="Rodea el edificio por el exterior, sin atravesarlo, de la losa sur a la norte. Gruesa y semitransparente.",
					),
					piece(
						x=1.9, y=3.6, z=-2.7, color="#EF4444", icon="WARNING", title="Cubierta",
						description="Revisar el remate antes de la lluvia.", text_color="#FFA500",
					),
				],
			),
			Visualization(
				user_id=operator, bim_model_id=model, name="Huecos y carpinterías", is_public=True,
				description="Contornos sobre las puertas, los ventanales y las claraboyas reales, cada familia de un color.",
				pieces=[
					rectangle("ZY", 6.08, -2.22, 4.54, 1.4, 2.09, "#B45309", "Puerta de acceso A", 2.5),
					rectangle("ZY", -2.3, -2.22, -10.01, 1.4, 2.09, "#B45309", "Puerta de acceso B", 2.5),
					rectangle("XY", 0.53, -2.01, -11.43, 0.96, 2.5, "#14B8A6", "Puerta acristalada norte", 2.5),
					rectangle("XY", 3.25, -2.01, 5.96, 0.96, 2.5, "#14B8A6", "Puerta acristalada sur", 2.5),
					rectangle("XY", 3.45, -1.95, -11.43, 4.83, 2.42, "#0EA5E9", "Ventanal norte, planta baja", 2.0),
					rectangle("XY", 0.21, 1.15, -11.43, 2.8, 2.41, "#0EA5E9", "Ventanal norte, planta alta", 2.0),
					rectangle("XY", 0.32, -1.95, 5.96, 4.83, 2.42, "#0EA5E9", "Ventanal sur, planta baja", 2.0),
					rectangle("XY", 3.56, 1.15, 5.96, 2.8, 2.41, "#0EA5E9", "Ventanal sur, planta alta", 2.0),
					rectangle("ZY", -2.3, 1.15, 4.35, 2.8, 2.41, "#6366F1", "Ventanal oeste", 2.0),
					rectangle("ZY", 6.08, 1.15, -9.82, 2.8, 2.41, "#6366F1", "Ventanal este", 2.0),
					rectangle("XZ", -1.13, 3.29, -0.97, 1.17, 1.22, "#FACC15", "Claraboya B", 3.0),
					rectangle("XZ", 4.9, 3.29, -4.5, 1.17, 1.22, "#FACC15", "Claraboya A", 3.0),
					piece(
						x=-1.13, y=3.29, z=-0.97, anchor_id=23162, color="#FACC15", icon="INFO", size=1.2, opacity=0.9,
						title="Claraboya de la vivienda B", description="Claraboya de 1180 x 1170 mm en la cubierta de la vivienda B.", title_position="ABOVE",
					),
					piece(
						x=4.9, y=3.29, z=-4.5, anchor_id=23251, color="#FACC15", icon="INFO", size=1.2, opacity=0.9,
						title="Claraboya de la vivienda A", description="Claraboya de 1180 x 1170 mm en la cubierta de la vivienda A.", title_position="ABOVE",
					),
					piece(
						x=0.53, y=-2.01, z=-11.43, anchor_id=21821, color="#14B8A6", icon="FLAG", size=1.1,
						title="Acceso acristalado norte", description="Puerta de vidrio de 813 x 2420 mm en la fachada norte.", title_position="RIGHT",
					),
					piece(
						x=3.25, y=-2.01, z=5.96, anchor_id=21929, color="#14B8A6", icon="FLAG", size=1.1,
						title="Acceso acristalado sur", description="Puerta de vidrio de 813 x 2420 mm en la fachada sur.", title_position="RIGHT",
					),
				],
			),
			Visualization(
				user_id=admin, bim_model_id=model, name="Volumen y escaleras",
				description="Privada. Estructura alámbrica del edificio (planta baja, planta alta, cubierta y aristas) y la línea de cada escalera con su pasamanos.",
				pieces=[
					rectangle("XZ", 1.89, -3.25, -2.73, 7.96, 16.97, "#22C55E", "Perímetro de la planta baja", 2.5),
					rectangle("XZ", 1.89, -0.15, -2.73, 7.96, 16.97, "#3B82F6", "Perímetro de la planta alta", 2.0, opacity=0.6),
					rectangle("XZ", 1.89, 3.2, -2.73, 7.96, 16.97, "#EF4444", "Perímetro de la cubierta", 2.5),
					DemoVisualizationData._vertical_line(-2.09, -11.22, -3.25, 3.2, "#94A3B8", "Arista noroeste", 1.5, opacity=0.6),
					DemoVisualizationData._vertical_line(5.87, -11.22, -3.25, 3.2, "#94A3B8", "Arista noreste", 1.5, opacity=0.6),
					DemoVisualizationData._vertical_line(-2.09, 5.75, -3.25, 3.2, "#94A3B8", "Arista suroeste", 1.5, opacity=0.6),
					DemoVisualizationData._vertical_line(5.87, 5.75, -3.25, 3.2, "#94A3B8", "Arista sureste", 1.5, opacity=0.6),
					DemoVisualizationData._polyline(
						points=DemoVisualizationData._points([(5.36, -3.0, 0.17), (5.36, -0.44, -3.3)]),
						color="#F97316", title="Escalera A", width=5.0,
						description="Línea de la escalera de la vivienda A, de la planta baja a la alta.",
					),
					DemoVisualizationData._polyline(
						points=DemoVisualizationData._points([(-1.59, -3.0, -5.64), (-1.59, -0.46, -2.2)]),
						color="#F97316", title="Escalera B", width=5.0,
						description="Línea de la escalera de la vivienda B, de la planta baja a la alta.",
					),
					DemoVisualizationData._polyline(
						points=DemoVisualizationData._points([(5.85, -2.19, 0.19), (5.85, 0.71, -3.56)]),
						color="#FACC15", title="Pasamanos A", width=2.0,
					),
					DemoVisualizationData._polyline(
						points=DemoVisualizationData._points([(-2.07, -2.19, -5.66), (-2.07, 0.71, -1.91)]),
						color="#FACC15", title="Pasamanos B", width=2.0,
					),
					piece(
						x=5.36, y=-1.73, z=-1.7, anchor_id=8970, color="#F97316", icon="INFO", size=1.2, title="Escalera de la vivienda A",
						description="Escalera residencial de la vivienda A.", title_position="RIGHT",
					),
					piece(
						x=-1.59, y=-1.73, z=-3.77, anchor_id=32063, color="#F97316", icon="INFO", size=1.2, title="Escalera de la vivienda B",
						description="Escalera residencial de la vivienda B.", title_position="BELOW",
					),
				],
			),
		];

	@staticmethod
	def _get_hub(admin: int, operator: int, operator2: int, model: int) -> list[Visualization]:
		"""Devuelve las visualizaciones del Digital Hub: mantenimiento, evacuación, incidencias, sótano, fachada y estructura.

		Args:
			admin: Identificador del administrador.
			operator: Identificador del primer operador.
			operator2: Identificador del segundo operador.
			model: Identificador del modelo del Digital Hub.

		Returns:
			Las visualizaciones del Digital Hub.
		"""
		piece = DemoVisualizationData._marker;
		rectangle = DemoVisualizationData._rectangle;
		# La ronda de mantenimiento alterna salas con los tramos de recorrido que las unen.
		maintenance_points: list[BIMModelNamedPoint] = [BIMModelNamedPoint(x=18.65, y=0.53, z=5.78, name="Sala 1-1")];
		maintenance_points.extend(DemoVisualizationData._points([
			(15.43, 0.05, 3.68), (15.43, 0.18, 3.68), (18.22, 1.95, 3.68), (18.21, 2.13, 2.18), (15.42, 3.9, 2.18),
		]));
		maintenance_points.append(BIMModelNamedPoint(x=18.65, y=4.43, z=2.87, name="Sala 2-1"));
		maintenance_points.extend(DemoVisualizationData._points([
			(7.88, 3.95, 5.25), (6.88, 3.95, 6.25), (-5.92, 3.95, 6.25), (-6.72, 3.95, 5.45), (-6.72, 3.95, 4.45), (-7.32, 3.95, 3.85),
		]));
		maintenance_points.append(
			BIMModelNamedPoint(x=-10.02, y=4.43, z=4.97, name="Sala 2-2", description="Aquí hay que revisar la ventilación."),
		);
		maintenance_points.extend(DemoVisualizationData._points([
			(-7.32, 3.95, 3.85), (-6.52, 3.95, 2.85), (-6.32, 3.95, 0.05), (-6.12, 3.95, -0.15), (-5.92, 3.95, -0.35),
			(-0.12, 3.95, -0.35), (0.08, 3.95, -0.15), (0.28, 3.95, 0.05), (0.28, 3.95, 0.25), (-0.52, 3.95, 1.05),
			(-2.92, 3.95, 1.05), (-3.57, 3.9, 1.55), (-3.57, 1.74, 4.35), (-5.07, 1.95, 4.29), (-5.07, -0.06, 1.55),
			(-3.57, 0.0, 2.03), (-3.57, -1.82, 4.35), (-5.07, -1.61, 4.29), (-5.07, -3.28, 2.03),
		]));
		maintenance_points.append(BIMModelNamedPoint(x=-5.07, y=-3.46, z=3.21, name="Escalera del sótano"));
		return [
			Visualization(
				user_id=operator, bim_model_id=model, name="Inspección de mantenimiento", is_public=True,
				description="Los marcadores se atenúan si el ratón no está encima.",
				pieces=[
					piece(
						x=18.65, y=0.53, z=5.78, anchor_id=4744, color="#22C55E", icon="CHECK", title="Sala 1-1",
						description="Revisión trimestral realizada.", dim_when_idle=True, highlight_on_select=True,
					),
					piece(
						x=18.65, y=4.43, z=2.87, anchor_id=12036, color="#22C55E", icon="CHECK", title="Sala 2-1",
						description="Pendiente de la próxima revisión.", dim_when_idle=True, highlight_on_select=True,
					),
					piece(
						x=-10.02, y=4.43, z=4.97, anchor_id=15258, color="#F59E0B", icon="WARNING", title="Sala 2-2",
						description="Ventilación con ruido.", link=DemoVisualizationData._BIM_LINK,
						dim_when_idle=True, highlight_on_select=True,
					),
					piece(
						x=-5.07, y=-3.46, z=3.21, anchor_id=35479, color="#F59E0B", icon="WARNING", size=1.2,
						title="Escalera del sótano", description="Revisar el antideslizante.",
						dim_when_idle=True, highlight_on_select=True,
					),
					DemoVisualizationData._polyline(
						points=maintenance_points,
						color="#22C55E", title="Ronda de mantenimiento", width=2.5,
						description="Orden de las revisiones, de la planta baja al sótano, por las escaleras y las puertas del edificio.",
					),
				],
			),
			Visualization(
				user_id=admin, bim_model_id=model, name="Evacuación y accesos", is_public=True,
				description="Salidas de emergencia de la planta baja y escalera de evacuación.",
				pieces=[
					piece(
						x=0.4, y=0.08, z=0.05, anchor_id=57325, color="#22C55E", icon="FLAG", title="Salida 1",
						description="Puerta de emergencia EN 179.",
						link=DemoVisualizationData._BIM_LINK, link_target="CURRENT_TAB", title_position="ABOVE",
					),
					piece(
						x=-5.77, y=0.08, z=0.86, anchor_id=61366, color="#22C55E", icon="FLAG", title="Salida 2",
						description="Puerta de emergencia EN 179.", title_position="ABOVE",
					),
					piece(
						x=-12.77, y=0.08, z=0.86, anchor_id=66265, color="#22C55E", icon="FLAG", title="Salida 3",
						description="Puerta de emergencia EN 179.", title_position="ABOVE",
					),
					piece(
						x=36.91, y=0.08, z=0.05, anchor_id=90017, color="#22C55E", icon="FLAG", title="Salida 4",
						description="Puerta de emergencia EN 179.", title_position="ABOVE",
					),
					piece(
						x=16.82, y=0.07, z=3.68, anchor_id=95172, color="#3B82F6", icon="INFO", size=1.3,
						title="Escalera de evacuación", description="Comunica las plantas en caso de evacuación.",
						highlight_on_select=True,
					),
					DemoVisualizationData._polyline(
						points=[
							BIMModelNamedPoint(x=15.43, y=0.18, z=3.68, name="Escalera de evacuación"),
							BIMModelNamedPoint(x=8.08, y=0.05, z=0.65),
							BIMModelNamedPoint(x=6.88, y=0.05, z=-0.35),
							BIMModelNamedPoint(x=1.08, y=0.05, z=-0.35),
							BIMModelNamedPoint(x=0.4, y=0.05, z=0.05, name="Salida 1", description="Salida más cercana a la escalera."),
						],
						color="#EF4444", title="Ruta de evacuación", width=4.0,
						description="Itinerario desde el pie de la escalera hasta la salida 1, esquivando los muros.",
					),
					DemoVisualizationData._polyline(
						points=[
							BIMModelNamedPoint(x=-12.77, y=0.05, z=0.86, name="Salida 3"),
							BIMModelNamedPoint(x=-5.77, y=0.05, z=0.86, name="Salida 2"),
							BIMModelNamedPoint(x=-0.12, y=0.05, z=0.65),
							BIMModelNamedPoint(x=0.28, y=0.05, z=0.25),
							BIMModelNamedPoint(x=0.4, y=0.05, z=0.05, name="Salida 1"),
							BIMModelNamedPoint(x=1.28, y=0.05, z=-0.35),
							BIMModelNamedPoint(x=36.28, y=0.05, z=-0.35),
							BIMModelNamedPoint(x=36.91, y=0.05, z=0.05, name="Salida 4"),
						],
						color="#22C55E", title="Pasillo de salidas", width=1.0, opacity=0.7,
						description="Itinerario por las cuatro salidas, junto a los muros y entre los pilares: línea fina para ver el conjunto.",
					),
				],
			),
			Visualization(
				user_id=operator2, bim_model_id=model, name="Incidencias abiertas",
				description="Privada del segundo operador.",
				pieces=[
					piece(
						x=47.33, y=4.43, z=4.97, anchor_id=17232, color="#DC2626", icon="WARNING", size=1.8, title="Fuga en 2-12",
						description="Gotera en el techo.", highlight_on_select=True,
					),
					piece(
						x=-9.32, y=4.43, z=9.85, anchor_id=18810, color="#FACC15", icon="WARNING", title="Luz 2-20",
						description="Luminaria fundida.", highlight_on_select=True,
					),
					piece(
						x=15.2, y=3.47, z=0.92, anchor_id=228169, color="#F59E0B", icon="PIN", size=0.7, opacity=0.6, title="Barandilla floja",
						description="Revisar los anclajes.", text_color="#FFA500",
					),
				],
			),
			Visualization(
				user_id=operator2, bim_model_id=model, name="Sótano B01", is_public=True,
				description="Algunos marcadores quedan tapados por el modelo al mirar desde arriba.",
				pieces=[
					piece(
						x=18.65, y=-3.12, z=-1.27, anchor_id=500, color="#64748B", icon="PIN", opacity=0.5, title="Sala 0-1",
						description="No se ve a través del modelo.", visible_through_model=False,
					),
					piece(
						x=-3.73, y=-3.12, z=-1.27, anchor_id=1072, color="#64748B", icon="PIN", opacity=0.5, title="Sala 0-2",
						description="No se ve a través del modelo.", visible_through_model=False,
					),
					piece(
						x=-2.35, y=-3.07, z=-4.74, anchor_id=1242, color="#3B82F6", icon="INFO", title="Sala 0-3",
						description="Sí se ve a través del modelo.",
					),
					piece(
						x=18.65, y=-4.49, z=-0.55, anchor_id=28398, color="#A855F7", icon="FLAG", size=1.2,
						title="Losa de cimentación", description="Hormigón de 300 mm.", title_position="BELOW",
					),
					DemoVisualizationData._polyline(
						points=[
							BIMModelNamedPoint(x=18.65, y=-3.12, z=-1.27, name="Sala 0-1"),
							BIMModelNamedPoint(x=-1.72, y=-3.2, z=-0.69, name="Puerta de la sala 0-2"),
							BIMModelNamedPoint(x=-3.73, y=-3.12, z=-1.27, name="Sala 0-2"),
							BIMModelNamedPoint(x=-1.52, y=-3.2, z=-0.69),
							BIMModelNamedPoint(x=-1.12, y=-3.2, z=-1.09),
							BIMModelNamedPoint(x=-1.12, y=-3.2, z=-2.69, name="Puerta de la sala 0-3"),
							BIMModelNamedPoint(x=-2.35, y=-3.07, z=-4.74, name="Sala 0-3"),
						],
						color="#64748B", title="Ronda del sótano", width=2.0, visible_through_model=False,
						description="Recorre el pasillo y entra por las puertas de las salas. Como los marcadores, queda tapada por el modelo al mirar desde arriba.",
					),
				],
			),
			Visualization(
				user_id=admin, bim_model_id=model, name="Fachada principal", is_public=True,
				description="Contornos sobre la entrada principal y las ventanas de la fachada sur: planta baja en azul y planta 1 en índigo.",
				pieces=[
					rectangle("XY", 11.15, 0.02, 12.73, 0.98, 1.98, "#22C55E", "Entrada principal 1", 3.0),
					rectangle("XY", 12.14, 0.02, 12.73, 0.98, 1.98, "#22C55E", "Entrada principal 2", 3.0),
					rectangle("XY", -9.35, 0.57, 12.82, 6.0, 1.53, "#0EA5E9", "Ventana de planta baja 1", 2.0),
					rectangle("XY", -2.35, 0.57, 12.82, 6.0, 1.53, "#0EA5E9", "Ventana de planta baja 2", 2.0),
					rectangle("XY", 4.65, 0.57, 12.82, 6.0, 1.53, "#0EA5E9", "Ventana de planta baja 3", 2.0),
					rectangle("XY", 18.65, 0.57, 12.82, 6.0, 1.53, "#0EA5E9", "Ventana de planta baja 4", 2.0),
					rectangle("XY", 25.65, 0.57, 12.82, 6.0, 1.53, "#0EA5E9", "Ventana de planta baja 5", 2.0),
					rectangle("XY", 32.65, 0.57, 12.82, 6.0, 1.53, "#0EA5E9", "Ventana de planta baja 6", 2.0),
					rectangle("XY", 39.65, 0.57, 12.82, 6.0, 1.53, "#0EA5E9", "Ventana de planta baja 7", 2.0),
					rectangle("XY", 46.65, 0.57, 12.82, 6.0, 1.53, "#0EA5E9", "Ventana de planta baja 8", 2.0),
					rectangle("XY", -9.35, 4.47, 12.82, 6.0, 1.53, "#6366F1", "Ventana de planta 1 (1)", 2.0),
					rectangle("XY", -2.35, 4.47, 12.82, 6.0, 1.53, "#6366F1", "Ventana de planta 1 (2)", 2.0),
					rectangle("XY", 4.65, 4.47, 12.82, 6.0, 1.53, "#6366F1", "Ventana de planta 1 (3)", 2.0),
					rectangle("XY", 11.65, 4.47, 12.82, 6.0, 1.53, "#6366F1", "Ventana de planta 1 (4)", 2.0),
					rectangle("XY", 18.65, 4.47, 12.82, 6.0, 1.53, "#6366F1", "Ventana de planta 1 (5)", 2.0),
					rectangle("XY", 25.65, 4.47, 12.82, 6.0, 1.53, "#6366F1", "Ventana de planta 1 (6)", 2.0),
					rectangle("XY", 32.65, 4.47, 12.82, 6.0, 1.53, "#6366F1", "Ventana de planta 1 (7)", 2.0),
					rectangle("XY", 39.65, 4.47, 12.82, 6.0, 1.53, "#6366F1", "Ventana de planta 1 (8)", 2.0),
					rectangle("XY", 46.65, 4.47, 12.82, 6.0, 1.53, "#6366F1", "Ventana de planta 1 (9)", 2.0),
					piece(
						x=11.15, y=0.02, z=12.73, anchor_id=172011, color="#22C55E", icon="FLAG", size=1.4, title="Acceso principal",
						description="Puerta doble de la fachada sur.", title_position="ABOVE",
					),
				],
			),
			Visualization(
				user_id=operator, bim_model_id=model, name="Estructura y escaleras",
				description="Privada. Estructura alámbrica entre los pilares de esquina (suelo, planta 1 y cubierta) y el trazado de las tres escaleras.",
				pieces=[
					rectangle("XZ", 18.65, -0.97, 2.93, 63.0, 19.6, "#22C55E", "Perímetro de la planta baja", 2.5),
					rectangle("XZ", 18.65, 2.93, 2.93, 63.0, 19.6, "#3B82F6", "Perímetro de la planta 1", 2.0, opacity=0.7),
					rectangle("XZ", 18.65, 6.43, 2.93, 63.0, 19.6, "#EF4444", "Perímetro de la cubierta", 2.5),
					DemoVisualizationData._vertical_line(-12.85, -6.87, -1.12, 6.43, "#94A3B8", "Pilar noroeste", 4.0, opacity=0.8),
					DemoVisualizationData._vertical_line(50.15, -6.87, -1.12, 6.43, "#94A3B8", "Pilar noreste", 4.0, opacity=0.8),
					DemoVisualizationData._vertical_line(-12.85, 12.73, -1.12, 6.43, "#94A3B8", "Pilar suroeste", 4.0, opacity=0.8),
					DemoVisualizationData._vertical_line(50.15, 12.73, -1.12, 6.43, "#94A3B8", "Pilar sureste", 4.0, opacity=0.8),
					DemoVisualizationData._polyline(
						points=DemoVisualizationData._points([
							(-5.07, -3.28, 2.03), (-5.07, -1.61, 4.29), (-3.57, -1.82, 4.35), (-3.57, 0.0, 2.03),
							(-5.07, -0.06, 1.55), (-5.07, 1.95, 4.29), (-3.57, 1.74, 4.35), (-3.57, 3.9, 1.55),
						]),
						color="#F97316", title="Escalera oeste", width=4.0,
						description="Del sótano a la planta 1, en cuatro tramos.",
					),
					DemoVisualizationData._polyline(
						points=DemoVisualizationData._points([
							(42.38, -3.28, 2.03), (42.45, -1.61, 4.3), (40.88, -1.82, 4.35), (40.88, 0.0, 2.03),
							(42.38, -0.06, 1.55), (42.45, 1.95, 4.3), (40.88, 1.74, 4.35), (40.88, 3.9, 1.55),
						]),
						color="#EAB308", title="Escalera este", width=4.0,
						description="Del sótano a la planta 1, en cuatro tramos.",
					),
					DemoVisualizationData._polyline(
						points=DemoVisualizationData._points([(15.43, 0.18, 3.68), (18.22, 1.95, 3.68), (18.21, 2.13, 2.18), (15.42, 3.9, 2.18)]),
						color="#EC4899", title="Escalera central", width=4.0,
						description="De la planta baja a la planta 1, en dos tramos.",
					),
					piece(
						x=42.38, y=-0.07, z=2.98, anchor_id=83138, color="#EAB308", icon="INFO", size=1.2, title="Arranque de la escalera este",
						description="Tramo de la escalera este entre la planta baja y la planta 1.", title_position="RIGHT",
					),
					piece(
						x=-12.85, y=0.71, z=-6.87, anchor_id=66552, color="#94A3B8", icon="PIN", size=1.4, title="Pilar de esquina",
						description="Pilar de hormigón de la esquina noroeste.", title_position="BELOW",
					),
				],
			),
		];

	@staticmethod
	def _get_wellness(admin: int, operator: int, operator2: int, model: int) -> list[Visualization]:
		"""Devuelve las visualizaciones del centro de bienestar: zonas, marcadores agrupados, señalización, puertas, plantas y estructura.

		Args:
			admin: Identificador del administrador.
			operator: Identificador del primer operador.
			operator2: Identificador del segundo operador.
			model: Identificador del modelo del centro de bienestar.

		Returns:
			Las visualizaciones del centro de bienestar.
		"""
		piece = DemoVisualizationData._marker;
		rectangle = DemoVisualizationData._rectangle;
		# El circuito del cliente alterna espacios con los tramos de recorrido que los unen.
		circuit_points: list[BIMModelNamedPoint] = [
			BIMModelNamedPoint(x=-2.09, y=1.06, z=7.48, name="Entrada"),
			BIMModelNamedPoint(x=-0.59, y=1.0, z=0.28, name="Recepción"),
		];
		circuit_points.extend(DemoVisualizationData._points([
			(-3.26, 1.0, -4.69), (-4.66, 1.0, -6.09), (-4.88, 0.94, -6.06), (-6.83, 3.09, -8.0),
			(-7.88, 3.09, -6.94), (-5.93, 5.29, -4.99), (-3.66, 5.4, -5.09), (-0.86, 5.4, -2.09), (-0.66, 5.4, 3.31),
		]));
		circuit_points.append(BIMModelNamedPoint(x=-0.26, y=4.64, z=7.08, name="Estudio de pilates"));
		circuit_points.extend(DemoVisualizationData._points([
			(-0.66, 5.4, 2.91), (-2.46, 5.4, -3.09), (-3.46, 5.4, -4.89), (-5.0, 5.34, -6.17), (-6.94, 7.49, -8.12),
			(-7.99, 7.49, -7.05), (-6.05, 9.69, -5.11), (-3.65, 9.5, -5.09), (0.75, 9.5, -0.29),
		]));
		circuit_points.append(BIMModelNamedPoint(x=0.67, y=9.29, z=2.96, name="Gimnasio"));
		return [
			Visualization(
				user_id=admin, bim_model_id=model, name="Zonas del centro", is_public=True,
				description="Título en distintas posiciones y colores.",
				pieces=[
					piece(
						x=-0.59, y=0.39, z=0.28, anchor_id=463861, color="#3B82F6", icon="INFO", size=1.3, title="Recepción",
						description="Atención al cliente. Horario de 8:00 a 21:00.",
						link=DemoVisualizationData._IFC_LINK, title_position="ABOVE",
					),
					piece(
						x=-0.26, y=4.64, z=7.08, anchor_id=348017, color="#A855F7", icon="PIN", title="Estudio de pilates",
						description="Máquinas Reformer y Cadillac.", text_color="#E9D5FF", title_position="RIGHT",
					),
					piece(
						x=0.67, y=9.29, z=2.96, anchor_id=522897, color="#F59E0B", icon="FLAG", title="Gimnasio",
						description="Sala de cardio con cintas y elípticas.",
						link=DemoVisualizationData._BIM_LINK, link_target="CURRENT_TAB", title_position="BELOW",
					),
					piece(
						x=-9.69, y=-0.06, z=11.85, anchor_id=266525, color="#64748B", icon="PIN", opacity=0.7,
						title="Aparcamiento", description="Plazas de 4800 x 2400 mm.", title_position="RIGHT",
					),
					piece(
						x=-2.09, y=1.06, z=7.48, anchor_id=76108, color="#22C55E", icon="CHECK", title="Entrada",
						description="Puerta exterior doble acristalada.", title_position="HIDDEN",
					),
					DemoVisualizationData._polyline(
						points=circuit_points,
						color="#A855F7", title="Circuito del cliente", width=3.0,
						description="Recorrido habitual de un cliente nuevo, de la entrada al gimnasio, por las puertas y las dos escaleras del edificio.",
					),
				],
			),
			Visualization(
				user_id=operator, bim_model_id=model, name="Marcadores agrupados", is_public=True,
				description="Cuatro duchas y un aseo muy juntos: se agrupan al alejar la cámara.",
				pieces=[
					piece(
						x=7.43, y=1.0, z=1.4, anchor_id=266235, color="#0EA5E9", icon="PIN", title="Ducha 1",
						description="Puerta corredera.",
					),
					piece(
						x=8.4, y=1.0, z=1.65, anchor_id=266283, color="#0EA5E9", icon="PIN", title="Ducha 2",
						description="Puerta corredera.",
					),
					piece(
						x=9.59, y=1.0, z=1.97, anchor_id=266318, color="#0EA5E9", icon="PIN", title="Ducha 3",
						description="Puerta corredera.",
					),
					piece(
						x=10.13, y=1.0, z=-0.05, anchor_id=266353, color="#0EA5E9", icon="PIN", title="Ducha 4",
						description="Puerta corredera.",
					),
					piece(
						x=6.89, y=-0.06, z=-2.08, anchor_id=226072, color="#14B8A6", icon="INFO", title="Aseo",
						description="Inodoro de vestuario.",
					),
					DemoVisualizationData._polyline(
						points=[
							BIMModelNamedPoint(x=7.43, y=1.0, z=0.6),
							BIMModelNamedPoint(x=8.4, y=1.0, z=0.85),
							BIMModelNamedPoint(x=9.59, y=1.0, z=1.17),
							BIMModelNamedPoint(x=10.13, y=1.0, z=-0.85),
						],
						color="#0EA5E9", title="Fila de duchas", width=1.5, opacity=0.8,
						description="Pasa por delante de las cuatro duchas, sin atravesar sus paredes y sin nombres de punto.",
					),
				],
			),
			Visualization(
				user_id=operator2, bim_model_id=model, name="Borrador de señalización",
				description="Privada: escaleras y barandillas.",
				pieces=[
					piece(
						x=-5.85, y=1.02, z=-7.03, anchor_id=547498, color="#F59E0B", icon="WARNING", size=1.4, title="Escalera",
						description="Poner cinta antideslizante.", highlight_on_select=True,
					),
					piece(
						x=-6.87, y=2.78, z=-6.99, anchor_id=669066, color="#F97316", icon="PIN", opacity=0.75, title="Barandilla",
						description="Altura de 1100 mm. Añadir rótulo de aforo.", title_position="RIGHT",
					),
					piece(
						x=-1.5, y=1.0, z=8.0, color="#10B981", icon="FLAG", size=1.8, opacity=0.9, title="Cartel de bienvenida",
						description="Marcador libre: aún sin anclar.",
					),
					DemoVisualizationData._polyline(
						points=[
							BIMModelNamedPoint(x=-5.85, y=1.02, z=-7.03, name="Escalera"),
							BIMModelNamedPoint(x=-6.87, y=2.78, z=-6.99, name="Barandilla"),
							BIMModelNamedPoint(x=-6.83, y=3.09, z=-8.0),
							BIMModelNamedPoint(x=-4.88, y=0.94, z=-6.06),
							BIMModelNamedPoint(x=-3.46, y=1.0, z=-4.89),
							BIMModelNamedPoint(x=-1.66, y=1.0, z=-1.89),
							BIMModelNamedPoint(x=-1.26, y=1.0, z=2.91),
							BIMModelNamedPoint(x=-1.5, y=1.0, z=8.0, name="Cartel de bienvenida"),
						],
						color="#F59E0B", title="Itinerario de rótulos", width=2.0,
						description="Borrador del orden en que se colocarán los rótulos, de la escalera a la entrada por el pasillo real.",
					),
				],
			),
			Visualization(
				user_id=operator, bim_model_id=model, name="Puertas y ventanas", is_public=True,
				description="Contornos sobre la entrada, las puertas interiores y las ventanas correderas de la planta baja.",
				pieces=[
					rectangle("XY", -2.09, 1.06, 7.48, 1.59, 2.24, "#B45309", "Puerta exterior", 2.5),
					rectangle("ZY", -2.52, 1.05, 5.47, 0.98, 2.21, "#B45309", "Puerta interior 1", 2.0),
					rectangle("ZY", -2.0, 1.05, 3.39, 0.98, 2.21, "#B45309", "Puerta interior 2", 2.0),
					rectangle("ZY", -0.22, 1.05, 3.86, 0.98, 2.21, "#B45309", "Puerta interior 3", 2.0),
					rectangle("XY", -0.97, 1.0, 3.05, 1.65, 2.11, "#14B8A6", "Puerta corredera", 2.5),
					rectangle("XY", -4.51, 1.47, 6.78, 1.55, 1.22, "#0EA5E9", "Ventana corredera 1", 2.0),
					rectangle("XY", 0.34, 1.47, 8.06, 1.55, 1.22, "#0EA5E9", "Ventana corredera 2", 2.0),
					piece(
						x=-0.97, y=1.0, z=3.05, anchor_id=76646, color="#14B8A6", icon="FLAG", size=1.1, title="Puerta corredera doble",
						description="Puerta doble corredera de 1650 mm.", title_position="BELOW",
					),
					piece(
						x=-4.51, y=1.47, z=6.78, anchor_id=4784, color="#38BDF8", icon="INFO", size=0.9, opacity=0.85, title="Ventana corredera",
						description="Ventana corredera de 1550 x 1220 mm.", title_position="ABOVE",
					),
				],
			),
			Visualization(
				user_id=admin, bim_model_id=model, name="Puertas por plantas", is_public=True,
				description="Cuatro puertas en diagonal del bloque oeste repetidas en las tres plantas: verde la baja, ámbar la 1 y morada la 2, con sus ejes verticales.",
				pieces=[
					rectangle("XY", -9.44, 1.0, -3.52, 0.76, 2.11, "#22C55E", "Puerta 1, planta baja", 2.0, angle=135.0),
					rectangle("XY", -8.76, 1.0, -4.2, 0.76, 2.11, "#22C55E", "Puerta 2, planta baja", 2.0, angle=135.0),
					rectangle("XY", -7.13, 1.0, -1.31, 0.76, 2.11, "#22C55E", "Puerta 3, planta baja", 2.0, angle=135.0),
					rectangle("XY", -6.48, 1.0, -1.96, 0.76, 2.11, "#22C55E", "Puerta 4, planta baja", 2.0, angle=135.0),
					rectangle("XY", -9.44, 5.4, -3.52, 0.76, 2.11, "#F59E0B", "Puerta 1, planta 1", 2.0, angle=135.0),
					rectangle("XY", -8.76, 5.4, -4.2, 0.76, 2.11, "#F59E0B", "Puerta 2, planta 1", 2.0, angle=135.0),
					rectangle("XY", -7.13, 5.4, -1.31, 0.76, 2.11, "#F59E0B", "Puerta 3, planta 1", 2.0, angle=135.0),
					rectangle("XY", -6.48, 5.4, -1.96, 0.76, 2.11, "#F59E0B", "Puerta 4, planta 1", 2.0, angle=135.0),
					rectangle("XY", -9.44, 9.5, -3.52, 0.76, 2.11, "#A855F7", "Puerta 1, planta 2", 2.0, angle=135.0),
					rectangle("XY", -8.76, 9.5, -4.2, 0.76, 2.11, "#A855F7", "Puerta 2, planta 2", 2.0, angle=135.0),
					rectangle("XY", -7.13, 9.5, -1.31, 0.76, 2.11, "#A855F7", "Puerta 3, planta 2", 2.0, angle=135.0),
					rectangle("XY", -6.48, 9.5, -1.96, 0.76, 2.11, "#A855F7", "Puerta 4, planta 2", 2.0, angle=135.0),
					DemoVisualizationData._vertical_line(-9.44, -3.52, 1.0, 9.5, "#94A3B8", "Eje de la puerta 1", 1.0, opacity=0.6),
					DemoVisualizationData._vertical_line(-8.76, -4.2, 1.0, 9.5, "#94A3B8", "Eje de la puerta 2", 1.0, opacity=0.6),
					DemoVisualizationData._vertical_line(-7.13, -1.31, 1.0, 9.5, "#94A3B8", "Eje de la puerta 3", 1.0, opacity=0.6),
					DemoVisualizationData._vertical_line(-6.48, -1.96, 1.0, 9.5, "#94A3B8", "Eje de la puerta 4", 1.0, opacity=0.6),
				],
			),
			Visualization(
				user_id=operator2, bim_model_id=model, name="Escaleras y pilares",
				description="Privada. Trazado de las dos escaleras del bloque oeste y los pilares sueltos del edificio.",
				pieces=[
					DemoVisualizationData._polyline(
						points=DemoVisualizationData._points([(-4.88, 0.94, -6.06), (-6.83, 3.09, -8.0), (-7.88, 3.09, -6.94), (-5.93, 5.29, -4.99)]),
						color="#F97316", title="Escalera de planta baja a planta 1", width=4.0,
						description="Dos tramos con un descansillo intermedio.",
					),
					DemoVisualizationData._polyline(
						points=DemoVisualizationData._points([(-5.0, 5.34, -6.17), (-6.94, 7.49, -8.12), (-7.99, 7.49, -7.05), (-6.05, 9.69, -5.11)]),
						color="#EAB308", title="Escalera de planta 1 a planta 2", width=4.0,
						description="Dos tramos con un descansillo intermedio.",
					),
					DemoVisualizationData._vertical_line(8.28, 10.0, -0.51, 8.44, "#94A3B8", "Trazado del pilar de acero", 4.0, opacity=0.8),
					DemoVisualizationData._vertical_line(-3.77, -9.75, -0.51, 4.34, "#94A3B8", "Pilar del lado norte 1", 3.0, opacity=0.8),
					DemoVisualizationData._vertical_line(5.53, -5.67, -0.51, 4.34, "#94A3B8", "Pilar del lado norte 2", 3.0, opacity=0.8),
					piece(
						x=8.28, y=3.97, z=10.01, anchor_id=619887, color="#94A3B8", icon="FLAG", size=1.4, title="Pilar de acero",
						description="Pilar universal de acero de unos 9 m de altura.", title_position="RIGHT",
					),
					piece(
						x=-6.9, y=3.19, z=-5.97, anchor_id=547738, color="#F97316", icon="INFO", size=1.2, title="Segundo tramo de escalera",
						description="Tramo que llega a la planta 1.", title_position="RIGHT",
					),
				],
			),
		];

	@staticmethod
	def _marker(
		x: float,
		y: float,
		z: float,
		anchor_id: int | None = BIMModelVisualizationMarkerPiece.anchor_id,
		color: str = VisualizationPieceAppearance.color,
		description: str = BIMModelVisualizationMarkerPiece.description,
		dim_when_idle: bool = BIMModelVisualizationMarkerPiece.dim_when_idle,
		highlight_on_select: bool = BIMModelVisualizationMarkerPiece.highlight_on_select,
		icon: str = BIMModelVisualizationMarkerPiece.icon,
		link: str = BIMModelVisualizationMarkerPiece.link,
		link_target: str = BIMModelVisualizationMarkerPiece.link_target,
		opacity: float = VisualizationPieceAppearance.opacity,
		size: float = BIMModelVisualizationMarkerPiece.size,
		text_color: str = BIMModelVisualizationMarkerPiece.text_color,
		title: str = BIMModelVisualizationMarkerPiece.title,
		title_position: str = BIMModelVisualizationMarkerPiece.title_position,
		visible_through_model: bool = VisualizationPieceAppearance.visible_through_model,
	) -> BIMModelVisualizationMarkerPiece:
		"""Crea un marcador demo con los datos que se escriben en cada visualización, que son los que difieren del marcador por defecto.

		Lo que no se indica toma el valor por defecto de la clase de dominio, que es el único sitio donde se define.

		Args:
			x: Coordenada X.
			y: Coordenada Y.
			z: Coordenada Z.
			anchor_id: Identificador local del elemento al que está anclado; None si está libre.
			color: Color del icono.
			description: Descripción.
			dim_when_idle: Si se atenúa mientras el ratón no está encima.
			highlight_on_select: Si al pulsarlo se resalta el elemento anclado.
			icon: Icono.
			link: Enlace.
			link_target: Dónde se abre el enlace.
			opacity: Opacidad.
			size: Tamaño.
			text_color: Color del título.
			title: Título.
			title_position: Dónde se escribe el título.
			visible_through_model: Si se ve a través del modelo.

		Returns:
			El marcador.
		"""
		return BIMModelVisualizationMarkerPiece(
			title=title,
			position=BIMModelPoint(x=x, y=y, z=z),
			appearance=VisualizationPieceAppearance(color=color, opacity=opacity, visible_through_model=visible_through_model),
			anchor_id=anchor_id,
			description=description,
			dim_when_idle=dim_when_idle,
			highlight_on_select=highlight_on_select,
			icon=icon,
			link=link,
			link_target=link_target,
			size=size,
			text_color=text_color,
			title_position=title_position,
		);

	@staticmethod
	def _polyline(
		points: list[BIMModelNamedPoint],
		color: str = VisualizationPieceAppearance.color,
		description: str = BIMModelVisualizationPolylinePiece.description,
		opacity: float = VisualizationPieceAppearance.opacity,
		title: str = BIMModelVisualizationPolylinePiece.title,
		visible_through_model: bool = VisualizationPieceAppearance.visible_through_model,
		width: float = BIMModelVisualizationPolylinePiece.width,
	) -> BIMModelVisualizationPolylinePiece:
		"""Crea una multilínea demo con los datos que se escriben en cada visualización.

		Lo que no se indica toma el valor por defecto de la clase de dominio, que es el único sitio donde se define.

		Args:
			points: Puntos de la línea, en orden.
			color: Color de la línea.
			description: Descripción.
			opacity: Opacidad.
			title: Título.
			visible_through_model: Si se ve a través del modelo.
			width: Grosor, en píxeles.

		Returns:
			La multilínea.
		"""
		return BIMModelVisualizationPolylinePiece(
			title=title,
			appearance=VisualizationPieceAppearance(color=color, opacity=opacity, visible_through_model=visible_through_model),
			description=description,
			width=width,
			points=points,
		);

	@staticmethod
	def _points(coordinates: list[tuple[float, float, float]]) -> list[BIMModelNamedPoint]:
		"""Crea los puntos de una multilínea demo a partir de sus coordenadas, sin nombre ni descripción.

		Args:
			coordinates: Coordenadas (x, y, z) de los puntos, en el orden en que se unen.

		Returns:
			Los puntos.
		"""
		result: list[BIMModelNamedPoint] = [];
		for x, y, z in coordinates:
			result.append(BIMModelNamedPoint(x=x, y=y, z=z));
		return result;

	@staticmethod
	def _rectangle(
		plane: str,
		x: float,
		y: float,
		z: float,
		width: float,
		height: float,
		color: str,
		title: str,
		line_width: float,
		opacity: float = VisualizationPieceAppearance.opacity,
		angle: float = 0.0,
	) -> BIMModelVisualizationPolylinePiece:
		"""Crea una multilínea cerrada con forma de rectángulo, para repasar el contorno de una puerta, una ventana o una estancia.

		El rectángulo se dibuja en un plano que pasa por el centro `(x, y, z)`. Se cierra repitiendo el primer punto al final.

		Args:
			plane: Plano del rectángulo. `XY`: vertical, con el ancho en X y el alto en Y (puerta o ventana en un muro de cara a Z).
				`ZY`: vertical, con el ancho en Z y el alto en Y (muro de cara a X). `XZ`: horizontal, con el ancho en X y el fondo en Z.
			x: Coordenada X del centro.
			y: Coordenada Y del centro.
			z: Coordenada Z del centro.
			width: Medida del primer eje del plano (X en `XY` y `XZ`, Z en `ZY`).
			height: Medida del segundo eje del plano (Y en `XY` y `ZY`, Z en `XZ`).
			color: Color de la línea.
			title: Título de la multilínea.
			line_width: Grosor de la línea, en píxeles.
			opacity: Opacidad de la línea.
			angle: Giro, en grados, del rectángulo sobre el eje vertical y alrededor de su centro (para puertas en muros en diagonal).

		Returns:
			La multilínea, con cinco puntos (los cuatro vértices y el primero repetido).

		Raises:
			ValueError: Si el plano no es `XY`, `ZY` ni `XZ`.
		"""
		half_width = width / 2;
		half_height = height / 2;
		corners: list[tuple[float, float, float]];
		if plane == "XY":
			corners = [
				(x - half_width, y - half_height, z), (x + half_width, y - half_height, z),
				(x + half_width, y + half_height, z), (x - half_width, y + half_height, z),
			];
		elif plane == "ZY":
			corners = [
				(x, y - half_height, z - half_width), (x, y - half_height, z + half_width),
				(x, y + half_height, z + half_width), (x, y + half_height, z - half_width),
			];
		elif plane == "XZ":
			corners = [
				(x - half_width, y, z - half_height), (x + half_width, y, z - half_height),
				(x + half_width, y, z + half_height), (x - half_width, y, z + half_height),
			];
		else:
			raise ValueError(f"Plano desconocido: '{plane}'. Debe ser 'XY', 'ZY' o 'XZ'.");

		# Se redondea al milímetro para que no queden restos de coma flotante, y se cierra repitiendo el primer vértice.
		cosine = math.cos(math.radians(angle));
		sine = math.sin(math.radians(angle));
		closed: list[tuple[float, float, float]] = [];
		for corner in corners + [corners[0]]:
			offset_x = corner[0] - x;
			offset_z = corner[2] - z;
			rotated_x = x + offset_x * cosine - offset_z * sine;
			rotated_z = z + offset_x * sine + offset_z * cosine;
			closed.append((round(rotated_x, 3), round(corner[1], 3), round(rotated_z, 3)));
		return DemoVisualizationData._polyline(
			points=DemoVisualizationData._points(closed),
			color=color, opacity=opacity, title=title, width=line_width,
		);

	@staticmethod
	def _vertical_line(
		x: float,
		z: float,
		y_start: float,
		y_end: float,
		color: str,
		title: str,
		line_width: float,
		opacity: float = VisualizationPieceAppearance.opacity,
	) -> BIMModelVisualizationPolylinePiece:
		"""Crea una multilínea vertical de dos puntos, para repasar una arista, un pilar o un eje.

		Args:
			x: Coordenada X de la línea.
			z: Coordenada Z de la línea.
			y_start: Altura del primer punto.
			y_end: Altura del segundo punto.
			color: Color de la línea.
			title: Título de la multilínea.
			line_width: Grosor de la línea, en píxeles.
			opacity: Opacidad de la línea.

		Returns:
			La multilínea, con dos puntos.
		"""
		return DemoVisualizationData._polyline(
			points=DemoVisualizationData._points([(x, y_start, z), (x, y_end, z)]),
			color=color, opacity=opacity, title=title, width=line_width,
		);

	# endregion PRIVATE STATIC METHODS
