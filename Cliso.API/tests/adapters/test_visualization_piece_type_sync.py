import dataclasses;
import re;
import typing;
import unittest;
from collections.abc import Callable;
from typing import ClassVar;

from pydantic import BaseModel;

import app.adapters.inbound.rest as rest_namespace;
from app.adapters.inbound.rest import VisualizationDto, VisualizationPieceMapper;
from app.adapters.outbound.persistence import (
	MySQLAdapter,
	SQLiteAdapter,
	SQLiteBIMModelRepository,
	SQLiteUserRepository,
	SQLiteVisualizationRepository,
	VisualizationPieceContentMapper,
);
from app.domain.models import VisualizationPiece, VisualizationPieceType;
from app.utils import FileUtils;
from tests.builders import BIMModelBuilder, MarkerPieceBuilder, PolylinePieceBuilder, UserBuilder, VisualizationBuilder;
from tests.helpers import TemporarySqliteDatabase;


class TestVisualizationPieceTypeSync(unittest.TestCase):
	"""Comprueba que cada tipo de pieza (`VisualizationPieceType`) está completo en todas las capas.

	Para cada tipo debe haber una clase de dominio, un DTO, soporte en el mapper REST y soporte en el mapper del
	contenido guardado. Al añadir un tipo nuevo sin completar alguna de esas piezas, estas pruebas fallan diciendo cuál falta.
	"""

	# region PRIVATE CONSTANTS

	_PIECE_BUILDERS: ClassVar[dict[VisualizationPieceType, Callable[[], VisualizationPiece]]] = {
		VisualizationPieceType.MARKER: MarkerPieceBuilder.build,
		VisualizationPieceType.POLYLINE: PolylinePieceBuilder.build,
	};
	"""Builder de `tests/builders` que crea una pieza de ejemplo de cada tipo. Al añadir un tipo hay que añadir su builder."""

	_FULL_PIECE_BUILDERS: ClassVar[dict[VisualizationPieceType, Callable[[], VisualizationPiece]]] = {
		VisualizationPieceType.MARKER: MarkerPieceBuilder.build_full,
		VisualizationPieceType.POLYLINE: PolylinePieceBuilder.build_full,
	};
	"""Builder que crea una pieza de cada tipo con todos sus datos distintos del valor por defecto. Al añadir un tipo hay que añadir el suyo."""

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
				version = VisualizationPieceContentMapper.get_version(piece);
				result = VisualizationPieceContentMapper.to_piece(1, piece_type.value, version, content);
			except ValueError as error:
				self.fail(f"El mapper del contenido no soporta el tipo de pieza '{piece_type.value}': {error}");

			self.assertEqual(piece_type, result.type);

	def test_every_piece_type_has_a_full_builder_that_changes_every_default(self) -> None:
		"""Cada tipo tiene un builder completo que da a cada campo con valor por defecto un valor distinto.

		Sin esto, un mapper que olvidara copiar un campo pasaría las pruebas de ida y vuelta, porque el valor por defecto
		coincidiría al volver.
		"""
		for piece_type in VisualizationPieceType:
			self.assertIn(piece_type, self._FULL_PIECE_BUILDERS, f"Falta el builder completo de '{piece_type.value}'");

			full = self._FULL_PIECE_BUILDERS[piece_type]();

			self.assertEqual(piece_type, full.type);
			for field in dataclasses.fields(full):
				has_default = field.default is not dataclasses.MISSING or field.default_factory is not dataclasses.MISSING;
				if field.name not in ("id", "type") and has_default:
					default_value = field.default;
					if field.default_factory is not dataclasses.MISSING:
						default_value = field.default_factory();
					else:
						# El valor por defecto es una constante: ya está en `default_value`.
						pass;
					self.assertNotEqual(
						default_value,
						getattr(full, field.name),
						f"El builder completo de '{piece_type.value}' deja el campo '{field.name}' con su valor por defecto",
					);
				else:
					# El `id` y el `type` no se comparan, y un campo sin valor por defecto siempre se indica.
					pass;

	def test_every_piece_type_keeps_all_its_data_through_the_rest_mapper(self) -> None:
		"""Pieza -> DTO -> pieza devuelve una pieza igual a la original, con todos los datos de cada tipo."""
		for piece_type in VisualizationPieceType:
			piece = self._build_full_piece(piece_type);

			result = VisualizationPieceMapper.to_domain(VisualizationPieceMapper.to_dto(piece));

			self.assertEqual(piece, result, f"El mapper REST pierde datos del tipo '{piece_type.value}'");

	def test_every_piece_type_keeps_all_its_data_through_the_stored_content(self) -> None:
		"""Pieza -> JSON guardado -> pieza devuelve una pieza igual a la original (con el `id` de la fila), con todos los datos de cada tipo."""
		for piece_type in VisualizationPieceType:
			piece = self._build_full_piece(piece_type);

			result = VisualizationPieceContentMapper.to_piece(
				7, piece_type.value, VisualizationPieceContentMapper.get_version(piece), VisualizationPieceContentMapper.to_content(piece)
			);

			self.assertEqual(dataclasses.replace(piece, id=7), result, f"El contenido guardado pierde datos del tipo '{piece_type.value}'");

	def test_every_piece_type_is_in_the_piece_type_table_of_both_basic_data_files(self) -> None:
		"""Los datos básicos de SQLite y de MySQL dan de alta en `visualization_piece_type` cada tipo de pieza y solo esos."""
		sqlite_script = FileUtils.read_text(SQLiteAdapter._BASIC_DATA_PATH);  # pyright: ignore[reportPrivateUsage]
		mysql_script = FileUtils.read_text(MySQLAdapter._BASIC_DATA_PATH);  # pyright: ignore[reportPrivateUsage]
		for script in (sqlite_script, mysql_script):
			codes = re.findall(r"'(\w+)'", re.search(r"INSERT INTO visualization_piece_type.*?;", script, re.DOTALL).group(0));  # pyright: ignore[reportOptionalMemberAccess]

			self.assertEqual(sorted(piece_type.value for piece_type in VisualizationPieceType), sorted(codes));

	def test_every_piece_type_is_accepted_by_the_visualization_dto(self) -> None:
		"""Un DTO de cada tipo, tal y como se serializa, se valida dentro de una visualización y vuelve a ser un DTO del mismo tipo."""
		for piece_type in VisualizationPieceType:
			dto = VisualizationPieceMapper.to_dto(self._build_full_piece(piece_type));

			visualization = VisualizationDto.model_validate(
				{"bim_model_id": 1, "name": "V", "pieces": [dto.model_dump()]}
			);

			assert visualization.pieces is not None;
			self.assertEqual(dto, visualization.pieces[0], f"VisualizationDto no admite el tipo '{piece_type.value}'");

	def test_every_piece_type_is_saved_and_read_back_by_the_sqlite_repository(self) -> None:
		"""Una visualización con una pieza de cada tipo se guarda en SQLite y se lee con las piezas iguales y en el mismo orden."""
		database = TemporarySqliteDatabase();
		database.create();
		try:
			user = SQLiteUserRepository(database.connect_provider()).add(UserBuilder.operator());
			model = SQLiteBIMModelRepository(database.connect_provider()).add(BIMModelBuilder.build());
			assert user.id is not None and model.id is not None;
			repository = SQLiteVisualizationRepository(database.connect_provider());
			pieces = [self._build_full_piece(piece_type) for piece_type in VisualizationPieceType];

			added = repository.add(VisualizationBuilder.build(user_id=user.id, bim_model_id=model.id, pieces=pieces));

			assert added.id is not None and added.pieces is not None;
			read = repository.get_by_id(added.id, 1);
			self.assertEqual(added.pieces, read.pieces);
			self.assertEqual(len(VisualizationPieceType), len(read.pieces or []));
		finally:
			database.dispose();

	# endregion PUBLIC METHODS

	# region PRIVATE METHODS

	def _build_full_piece(self, piece_type: VisualizationPieceType) -> VisualizationPiece:
		"""Crea una pieza de un tipo con todos sus datos distintos del valor por defecto.

		Args:
			piece_type: Tipo de pieza.

		Returns:
			La pieza de ese tipo.
		"""
		builder = self._FULL_PIECE_BUILDERS.get(piece_type);
		if builder is None:
			self.fail(f"Falta el builder completo de '{piece_type.value}' en tests/builders (añádelo a _FULL_PIECE_BUILDERS)");

		return builder();

	def _find_domain_class(self, piece_type: VisualizationPieceType) -> type[VisualizationPiece] | None:
		"""Busca la clase de dominio de un tipo de pieza.

		Args:
			piece_type: Tipo de pieza.

		Returns:
			La subclase de `VisualizationPiece` cuyo `type` por defecto es ese tipo, o None si no hay ninguna.
		"""
		found: type[VisualizationPiece] | None = None;
		for domain_class in self._collect_subclasses(VisualizationPiece):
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

	def _collect_subclasses(self, base_class: type[VisualizationPiece]) -> list[type[VisualizationPiece]]:
		"""Reúne todas las clases que descienden de una clase, a cualquier nivel de la jerarquía (hijas, nietas...).

		Args:
			base_class: Clase de la que se parte.

		Returns:
			Las clases descendientes, sin incluir la propia `base_class`.
		"""
		collected: list[type[VisualizationPiece]] = [];
		for child in base_class.__subclasses__():
			collected.append(child);
			collected.extend(self._collect_subclasses(child));
		return collected;

	# endregion PRIVATE METHODS
