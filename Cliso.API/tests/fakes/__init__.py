"""Dobles en memoria de los puertos de salida, para probar sin base de datos ni disco."""

from tests.fakes.fake_application_parameter_repository import FakeApplicationParameterRepository;
from tests.fakes.fake_async_byte_stream import FakeAsyncByteStream;
from tests.fakes.fake_bim_model_file_storage import FakeBIMModelFileStorage;
from tests.fakes.fake_bim_model_repository import FakeBIMModelRepository;
from tests.fakes.fake_server_health_probe import FakeServerHealthProbe;
from tests.fakes.fake_user_repository import FakeUserRepository;
from tests.fakes.fake_visualization_repository import FakeVisualizationRepository;

__all__ = [
	"FakeApplicationParameterRepository",
	"FakeAsyncByteStream",
	"FakeBIMModelFileStorage",
	"FakeBIMModelRepository",
	"FakeServerHealthProbe",
	"FakeUserRepository",
	"FakeVisualizationRepository",
];
