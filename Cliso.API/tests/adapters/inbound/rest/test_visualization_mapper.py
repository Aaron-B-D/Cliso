import unittest;

from app.adapters.inbound.rest import (
	BIMModelPointDto,
	BIMModelVisualizationMarkerPieceDto,
	BIMModelVisualizationPolylinePieceDto,
	VisualizationDto,
	VisualizationMapper,
	VisualizationPieceAppearanceDto,
);
from app.domain.models import BIMModelVisualizationMarkerPiece, BIMModelVisualizationPolylinePiece;
from tests.builders import MarkerPieceBuilder, PolylinePieceBuilder, VisualizationBuilder;


class TestVisualizationMapper(unittest.TestCase):
	"""Pruebas de la conversión entre la visualización de dominio y su DTO."""

	# region PUBLIC METHODS

	def test_to_dto_copies_every_field(self) -> None:
		"""Al convertir a DTO se copian, campo a campo, los datos de la visualización."""
		visualization = VisualizationBuilder.build(
			id=8,
			user_id=2,
			bim_model_id=5,
			name="Vista",
			description="Desc",
			observations="Obs",
			is_public=True,
		);

		dto = VisualizationMapper.to_dto(visualization);

		self.assertEqual(8, dto.id);
		self.assertEqual(2, dto.user_id);
		self.assertEqual(5, dto.bim_model_id);
		self.assertEqual("Vista", dto.name);
		self.assertEqual("Desc", dto.description);
		self.assertEqual("Obs", dto.observations);
		self.assertTrue(dto.is_public);

	def test_to_dto_without_loaded_pieces_gives_none(self) -> None:
		"""Si las piezas no se han cargado (None), el DTO también lleva None, no una lista vacía."""
		visualization = VisualizationBuilder.build(id=1, pieces=None);

		dto = VisualizationMapper.to_dto(visualization);

		self.assertIsNone(dto.pieces);

	def test_to_dto_with_empty_pieces_gives_empty_list(self) -> None:
		"""Una lista de piezas vacía se conserva vacía."""
		visualization = VisualizationBuilder.build(id=1, pieces=[]);

		dto = VisualizationMapper.to_dto(visualization);

		self.assertEqual([], dto.pieces);

	def test_to_dto_converts_pieces_in_order(self) -> None:
		"""Las piezas se convierten una a una y en el mismo orden."""
		pieces = [MarkerPieceBuilder.build(id=1, x=1.0), MarkerPieceBuilder.build(id=2, x=2.0)];
		visualization = VisualizationBuilder.build(id=1, pieces=[pieces[0], pieces[1]]);

		dto = VisualizationMapper.to_dto(visualization);

		self.assertIsNotNone(dto.pieces);
		if dto.pieces is not None:
			self.assertEqual([1, 2], [piece.id for piece in dto.pieces]);
			first = dto.pieces[0];
			second = dto.pieces[1];
			assert isinstance(first, BIMModelVisualizationMarkerPieceDto);
			assert isinstance(second, BIMModelVisualizationMarkerPieceDto);
			self.assertEqual([1.0, 2.0], [first.position.x, second.position.x]);
		else:
			self.fail("El DTO no lleva piezas");

	def test_to_domain_copies_client_fields(self) -> None:
		"""Al convertir a dominio se copian los datos que decide el cliente y el propietario sale del argumento."""
		dto = VisualizationDto(
			bim_model_id=5, name="Vista", description="Desc", observations="Obs", is_public=True
		);

		visualization = VisualizationMapper.to_domain(dto, 12);

		self.assertEqual(12, visualization.user_id);
		self.assertEqual(5, visualization.bim_model_id);
		self.assertEqual("Vista", visualization.name);
		self.assertEqual("Desc", visualization.description);
		self.assertEqual("Obs", visualization.observations);
		self.assertTrue(visualization.is_public);
		self.assertTrue(visualization.active);

	def test_to_domain_ignores_id_and_user_id_of_the_dto(self) -> None:
		"""El id y el propietario que mande el cliente se ignoran: el propietario es el de la sesión."""
		dto = VisualizationDto(id=99, user_id=666, bim_model_id=1, name="Vista");

		visualization = VisualizationMapper.to_domain(dto, 3);

		self.assertIsNone(visualization.id);
		self.assertEqual(3, visualization.user_id);

	def test_to_domain_without_pieces_gives_none(self) -> None:
		"""Sin piezas en el DTO (None), el dominio también lleva None: al modificar, no se tocan las existentes."""
		dto = VisualizationDto(bim_model_id=1, name="Vista", pieces=None);

		visualization = VisualizationMapper.to_domain(dto, 1);

		self.assertIsNone(visualization.pieces);

	def test_to_domain_converts_pieces_ignoring_their_ids(self) -> None:
		"""Las piezas del DTO se convierten en marcadores de dominio sin id."""
		dto = VisualizationDto(
			bim_model_id=1,
			name="Vista",
			pieces=[
				BIMModelVisualizationMarkerPieceDto(
					id=10,
					position=BIMModelPointDto(x=1.0, y=2.0, z=3.0),
					appearance=VisualizationPieceAppearanceDto(color="#112233"),
				),
				BIMModelVisualizationMarkerPieceDto(id=11, position=BIMModelPointDto(x=4.0, y=5.0, z=6.0)),
			],
		);

		visualization = VisualizationMapper.to_domain(dto, 1);

		self.assertIsNotNone(visualization.pieces);
		if visualization.pieces is not None:
			self.assertEqual(2, len(visualization.pieces));
			first = visualization.pieces[0];
			self.assertIsNone(first.id);
			self.assertIsInstance(first, BIMModelVisualizationMarkerPiece);
			if isinstance(first, BIMModelVisualizationMarkerPiece):
				self.assertEqual("#112233", first.appearance.color);
				self.assertEqual(1.0, first.position.x);
			else:
				self.fail("La primera pieza no es un marcador");
		else:
			self.fail("La visualización no lleva piezas");

	def test_pieces_of_both_types_keep_their_type_and_order_in_both_directions(self) -> None:
		"""Marcadores y multilíneas mezclados se convierten a DTO y de vuelta conservando el tipo y el orden."""
		visualization = VisualizationBuilder.build(
			pieces=[MarkerPieceBuilder.build(id=1), PolylinePieceBuilder.build(id=2), MarkerPieceBuilder.build(id=3)]
		);

		dto = VisualizationMapper.to_dto(visualization);
		result = VisualizationMapper.to_domain(dto, 1);

		assert dto.pieces is not None and result.pieces is not None;
		self.assertEqual(["MARKER", "POLYLINE", "MARKER"], [piece.type for piece in dto.pieces]);
		self.assertIsInstance(dto.pieces[1], BIMModelVisualizationPolylinePieceDto);
		self.assertEqual(
			[BIMModelVisualizationMarkerPiece, BIMModelVisualizationPolylinePiece, BIMModelVisualizationMarkerPiece],
			[type(piece) for piece in result.pieces],
		);

	# endregion PUBLIC METHODS
