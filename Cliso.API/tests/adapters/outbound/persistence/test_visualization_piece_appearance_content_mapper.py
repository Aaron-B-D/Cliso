import unittest;

from app.adapters.outbound.persistence import (
	BIMModelNamedPointContentMapper,
	BIMModelPointContentMapper,
	VisualizationPieceAppearanceContentMapper,
);
from app.domain.models import BIMModelNamedPoint, BIMModelPoint, VisualizationPieceAppearance;


class TestVisualizationPieceAppearanceContentMapper(unittest.TestCase):
	"""Pruebas de la conversión entre la apariencia y los puntos de dominio y sus objetos del JSON guardado."""

	# region PUBLIC METHODS

	def test_appearance_round_trip_keeps_every_field(self) -> None:
		"""La apariencia conserva color, opacidad y visibilidad a través del modelo en la ida y la vuelta."""
		appearance = VisualizationPieceAppearance(color="#00ff7f", opacity=0.25, visible_through_model=False);

		data = VisualizationPieceAppearanceContentMapper.to_data(appearance);

		self.assertEqual({"color": "#00ff7f", "opacity": 0.25, "visible_through_model": False}, data);
		self.assertEqual(appearance, VisualizationPieceAppearanceContentMapper.from_data(1, data));

	def test_appearance_missing_data_takes_the_domain_defaults(self) -> None:
		"""Lo que falta en el JSON toma el valor por defecto de la apariencia de dominio."""
		self.assertEqual(VisualizationPieceAppearance(), VisualizationPieceAppearanceContentMapper.from_data(1, {}));

	def test_appearance_raises_if_a_value_is_invalid(self) -> None:
		"""Un color mal formado o una opacidad fuera de rango lanzan `ValueError`."""
		with self.assertRaises(ValueError):
			VisualizationPieceAppearanceContentMapper.from_data(1, {"color": "rojo"});
		with self.assertRaises(ValueError):
			VisualizationPieceAppearanceContentMapper.from_data(1, {"opacity": 1.5});
		with self.assertRaises(ValueError):
			VisualizationPieceAppearanceContentMapper.from_data(1, {"visible_through_model": "si"});

	def test_point_round_trip_keeps_the_coordinates(self) -> None:
		"""Un punto conserva sus tres coordenadas en la ida y la vuelta."""
		point = BIMModelPoint(x=1.5, y=-2.0, z=3.25);

		data = BIMModelPointContentMapper.to_data(point);

		self.assertEqual({"x": 1.5, "y": -2.0, "z": 3.25}, data);
		self.assertEqual(point, BIMModelPointContentMapper.from_data(1, data));

	def test_point_raises_if_a_coordinate_is_missing(self) -> None:
		"""Un punto sin alguna coordenada lanza `ValueError`."""
		with self.assertRaises(ValueError):
			BIMModelPointContentMapper.from_data(1, {"x": 1, "y": 2});

	def test_named_point_round_trip_and_empty_defaults_for_the_texts(self) -> None:
		"""Un punto con nombre conserva coordenadas, nombre y descripción; si faltan los textos, quedan vacíos."""
		point = BIMModelNamedPoint(x=1.0, y=2.0, z=3.0, name="Puerta", description="Entrada");

		data = BIMModelNamedPointContentMapper.to_data(point);

		self.assertEqual({"x": 1.0, "y": 2.0, "z": 3.0, "name": "Puerta", "description": "Entrada"}, data);
		self.assertEqual(point, BIMModelNamedPointContentMapper.from_data(1, data));
		self.assertEqual(
			BIMModelNamedPoint(x=1.0, y=2.0, z=3.0, name="", description=""),
			BIMModelNamedPointContentMapper.from_data(1, {"x": 1, "y": 2, "z": 3}),
		);

	# endregion PUBLIC METHODS
