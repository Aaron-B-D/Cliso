import dataclasses;
import typing;
import unittest;
from collections.abc import Callable;
from typing import ClassVar;

from pydantic import BaseModel;

import app.adapters.inbound.rest as rest_namespace;
from app.adapters.inbound.rest import VisualizationPieceMapper;
from app.adapters.outbound.persistence import VisualizationPieceContentMapper;
from app.domain.models import VisualizationPiece, VisualizationPieceType;
from tests.builders import MarkerPieceBuilder;


class TestVisualizationPieceTypeSync(unittest.TestCase):
	"""Comprueba que cada tipo de pieza (`VisualizationPieceType`) está completo en todas las capas.

	Para cada tipo debe haber una clase de dominio, un DTO, soporte en el mapper REST y soporte en el mapper del
	contenido guardado. Al añadir un tipo nuevo sin completar alguna de esas piezas, estas pruebas fallan diciendo cuál falta.
	"""

	# region PRIVATE CONSTANTS

	_PIECE_BUILDERS: ClassVar[dict[VisualizationPieceType, Callable[[], VisualizationPiece]]] = {
		VisualizationPieceType.MARKER: MarkerPieceBuilder.build,
	};
	"""Builder de `tests/builders` que crea una pieza de ejemplo de cada tipo. Al añadir un tipo hay que añadir su builder."""

	# endregion PRIVATE CONSTANTS

	# region PUBLIC METHODS

	def test_every_piece_type_has_a_builder(self) -> None:
		"""Cada tipo tiene un builder en `tests/builders` con el que las demás pruebas crean piezas de ese tipo."""
		for piece_type in VisualizationPieceType:
			self.assertIn(piece_type, self._PIECE_BUILDERS, f"Falta el builder de '{piece_type.value}'");

			piece = self._PIECE_BUILDERS[piece_type]();

			self.assertEqual(piece_type, piece.type);

	def test_every_piece_type_has_a_domain_class(self) -> None:
		"""Cada tipo tiene una clase de dominio cuyo `type` por defecto es ese tipo."""
		for piece_type in VisualizationPieceType:
			domain_class = self._find_domain_class(piece_type);

			self.assertIsNotNone(domain_class, f"Falta la clase de dominio del tipo de pieza '{piece_type.value}'");

	def test_every_piece_type_has_a_dto(self) -> None:
		"""Cada tipo tiene un DTO, exportado por el namespace `rest`, cuyo campo `type` admite ese tipo."""
		for piece_type in VisualizationPieceType:
			dto_class = self._find_dto_class(piece_type);

			self.assertIsNotNone(dto_class, f"Falta el DTO del tipo de pieza '{piece_type.value}'");

	def test_every_piece_type_has_a_rest_mapper(self) -> None:
		"""El mapper REST convierte una pieza de cada tipo a DTO y de vuelta al mismo tipo."""
		for piece_type in VisualizationPieceType:
			piece = self._build_piece(piece_type);

			try:
				dto = VisualizationPieceMapper.to_dto(piece);
				result = VisualizationPieceMapper.to_domain(dto);
			except ValueError as error:
				self.fail(f"El mapper REST no soporta el tipo de pieza '{piece_type.value}': {error}");

			self.assertEqual(piece_type.value, dto.type);
			self.assertEqual(piece_type, result.type);

	def test_every_piece_type_has_a_content_mapper(self) -> None:
		"""El mapper del contenido guardado escribe y vuelve a leer una pieza de cada tipo."""
		for piece_type in VisualizationPieceType:
			piece = self._build_piece(piece_type);

			try:
				content = VisualizationPieceContentMapper.to_content(piece);
				result = VisualizationPieceContentMapper.to_piece(1, content);
			except ValueError as error:
				self.fail(f"El mapper del contenido no soporta el tipo de pieza '{piece_type.value}': {error}");

			self.assertEqual(piece_type, result.type);

	# endregion PUBLIC METHODS

	# region PRIVATE METHODS

	def _find_domain_class(self, piece_type: VisualizationPieceType) -> type[VisualizationPiece] | None:
		"""Busca la clase de dominio de un tipo de pieza.

		Args:
			piece_type: Tipo de pieza.

		Returns:
			La subclase de `VisualizationPiece` cuyo `type` por defecto es ese tipo, o None si no hay ninguna.
		"""
		found: type[VisualizationPiece] | None = None;
		for domain_class in VisualizationPiece.__subclasses__():
			for field in dataclasses.fields(domain_class):
				if field.name == "type" and field.default == piece_type:
					found = domain_class;
				else:
					# Otro campo, o un tipo distinto: no es la clase buscada.
					pass;
		return found;

	def _find_dto_class(self, piece_type: VisualizationPieceType) -> type[BaseModel] | None:
		"""Busca el DTO de un tipo de pieza entre los exportados por el namespace `rest`.

		Args:
			piece_type: Tipo de pieza.

		Returns:
			El DTO cuyo campo `type` es un literal que incluye ese tipo, o None si no hay ninguno.
		"""
		found: type[BaseModel] | None = None;
		for name in rest_namespace.__all__:
			exported = getattr(rest_namespace, name);
			if isinstance(exported, type) and issubclass(exported, BaseModel) and "type" in exported.model_fields:
				annotation = exported.model_fields["type"].annotation;
				if piece_type.value in typing.get_args(annotation):
					found = exported;
				else:
					# Su campo `type` es de otro tipo de pieza.
					pass;
			else:
				# No es un DTO con campo `type`.
				pass;
		return found;

	def _build_piece(self, piece_type: VisualizationPieceType) -> VisualizationPiece:
		"""Crea una pieza de dominio de un tipo con el builder de ese tipo.

		Args:
			piece_type: Tipo de pieza.

		Returns:
			La pieza de ese tipo.
		"""
		builder = self._PIECE_BUILDERS.get(piece_type);
		if builder is None:
			self.fail(f"Falta el builder de '{piece_type.value}' en tests/builders (añádelo a _PIECE_BUILDERS)");

		return builder();

	# endregion PRIVATE METHODS
