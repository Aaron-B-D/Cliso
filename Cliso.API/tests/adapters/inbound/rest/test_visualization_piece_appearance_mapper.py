import unittest;

from app.adapters.inbound.rest import VisualizationPieceAppearanceDto, VisualizationPieceAppearanceMapper;
from app.domain.models import VisualizationPieceAppearance;


class TestVisualizationPieceAppearanceMapper(unittest.TestCase):
	"""Pruebas de la conversión entre la apariencia de una pieza de dominio y su DTO."""

	# region PUBLIC METHODS

	def test_to_dto_copies_every_field(self) -> None:
		"""La apariencia se convierte copiando color, opacidad y visibilidad a través del modelo."""
		appearance = VisualizationPieceAppearance(color="#123456", opacity=0.4, visible_through_model=False);

		dto = VisualizationPieceAppearanceMapper.to_dto(appearance);

		self.assertEqual("#123456", dto.color);
		self.assertEqual(0.4, dto.opacity);
		self.assertFalse(dto.visible_through_model);

	def test_to_domain_copies_every_field(self) -> None:
		"""Un DTO se convierte en una apariencia de dominio con los mismos datos."""
		dto = VisualizationPieceAppearanceDto(color="#ABCDEF", opacity=0.9, visible_through_model=False);

		appearance = VisualizationPieceAppearanceMapper.to_domain(dto);

		self.assertEqual(VisualizationPieceAppearance(color="#ABCDEF", opacity=0.9, visible_through_model=False), appearance);

	def test_the_default_appearance_survives_to_dto_and_back(self) -> None:
		"""La apariencia por defecto de dominio y la del DTO coinciden."""
		result = VisualizationPieceAppearanceMapper.to_domain(VisualizationPieceAppearanceMapper.to_dto(VisualizationPieceAppearance()));

		self.assertEqual(VisualizationPieceAppearance(), result);
		self.assertEqual(VisualizationPieceAppearanceMapper.to_dto(VisualizationPieceAppearance()), VisualizationPieceAppearanceDto());

	# endregion PUBLIC METHODS
